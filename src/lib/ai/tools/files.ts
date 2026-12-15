import {
  grepFiles,
  listTree,
  resolveInRoot,
  searchFiles,
  type FsRoot,
} from "@/lib/fs";
import {
  arrayBufferToBase64,
  getReadableMediaType,
  isImageMedia,
  isPdfMedia,
  MAX_MEDIA_SIZE,
} from "@/lib/utils/images";
import {
  copyFile,
  mkdir,
  readDir,
  readFile,
  readTextFile,
  remove,
  rename,
  stat,
  writeTextFile,
} from "@tauri-apps/plugin-fs";
import { tool } from "ai";
import { z } from "zod";
import { writeTool } from "./define";

interface Opts {
  roots: FsRoot[];
}

const folderSchema = z
  .string()
  .describe("Path of a connected folder, as returned by list_folders.");

const entrySchema = z.object({
  name: z.string(),
  isFile: z.boolean(),
  isDirectory: z.boolean(),
  isSymlink: z.boolean(),
});

const mediaOutputSchema = z.object({
  name: z.string(),
  mediaType: z.string(),
  size: z.number(),
  base64: z.string(),
});

const successOutputSchema = z.object({ success: z.literal(true) });

const listFoldersInputSchema = z.object({});
const listFoldersOutputSchema = z.array(
  z.object({ name: z.string(), path: z.string() }),
);
const listFolderInputSchema = z.object({
  folder: folderSchema,
  path: z
    .string()
    .optional()
    .describe("Relative path to a directory. Defaults to the folder root."),
});
const listFolderOutputSchema = z.array(entrySchema);
const readFileInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path to the file."),
  offset: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("First line to return (1-based). Defaults to 1."),
  limit: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Maximum number of lines to return."),
});
const readFileOutputSchema = z.object({
  content: z.string(),
  startLine: z.number(),
  totalLines: z.number(),
  truncated: z.boolean(),
});
const readMediaInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path to the file."),
});
const statInputSchema = z.object({
  folder: folderSchema,
  path: z
    .string()
    .optional()
    .describe("Relative path. Defaults to the folder root."),
});
const statOutputSchema = z.object({
  isFile: z.boolean(),
  isDirectory: z.boolean(),
  isSymlink: z.boolean(),
  size: z.number(),
  mtime: z.number().nullable(),
  readonly: z.boolean(),
});
const writeFileInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path to the file."),
  content: z.string(),
  append: z.boolean().optional(),
});
const editFileInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path to the file."),
  old: z.string().describe("Exact text to find."),
  new: z.string().describe("Replacement text."),
  replaceAll: z.boolean().optional(),
});
const editFileOutputSchema = z.object({
  success: z.literal(true),
  replacements: z.number(),
});
const makeDirInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path of the directory to create."),
});
const removePathInputSchema = z.object({
  folder: folderSchema,
  path: z.string().describe("Relative path to remove."),
});
const movePathInputSchema = z.object({
  folder: folderSchema,
  from: z.string().describe("Relative source path."),
  to: z.string().describe("Relative destination path."),
});
const searchFilesInputSchema = z.object({
  folder: folderSchema,
  glob: z
    .string()
    .optional()
    .describe('Glob to filter file paths, e.g. "**/*.ts" or "src/**".'),
  limit: z.number().int().positive().max(1000).optional(),
});
const searchFilesOutputSchema = z.array(z.object({ path: z.string() }));
const grepFilesInputSchema = z.object({
  folder: folderSchema,
  pattern: z.string().describe("Regular expression to search for."),
  glob: z
    .string()
    .optional()
    .describe("Glob to limit which files are searched."),
  caseSensitive: z.boolean().optional().describe("Defaults to true."),
  limit: z.number().int().positive().max(1000).optional(),
});
const grepFilesOutputSchema = z.array(
  z.object({ path: z.string(), line: z.number(), text: z.string() }),
);
const listTreeInputSchema = z.object({
  folder: folderSchema,
  path: z
    .string()
    .optional()
    .describe("Relative directory to list. Defaults to the folder root."),
  depth: z.number().int().positive().max(12).optional(),
  limit: z.number().int().positive().max(1000).optional(),
});
const listTreeOutputSchema = z.array(
  z.object({ path: z.string(), isDir: z.boolean(), depth: z.number() }),
);

export const fileToolSchemas = {
  list_folders: { input: listFoldersInputSchema, output: listFoldersOutputSchema },
  list_folder: { input: listFolderInputSchema, output: listFolderOutputSchema },
  search_files: { input: searchFilesInputSchema, output: searchFilesOutputSchema },
  grep_files: { input: grepFilesInputSchema, output: grepFilesOutputSchema },
  list_tree: { input: listTreeInputSchema, output: listTreeOutputSchema },
  read_file: { input: readFileInputSchema, output: readFileOutputSchema },
  read_image: { input: readMediaInputSchema, output: mediaOutputSchema },
  read_pdf: { input: readMediaInputSchema, output: mediaOutputSchema },
  stat: { input: statInputSchema, output: statOutputSchema },
  write_file: { input: writeFileInputSchema, output: successOutputSchema },
  edit_file: { input: editFileInputSchema, output: editFileOutputSchema },
  make_dir: { input: makeDirInputSchema, output: successOutputSchema },
  remove_path: { input: removePathInputSchema, output: successOutputSchema },
  move_path: { input: movePathInputSchema, output: successOutputSchema },
  copy_path: { input: movePathInputSchema, output: successOutputSchema },
} as const;

const findRoot = (roots: FsRoot[], folder: string): FsRoot => {
  const root = roots.find((r) => r.name === folder || r.id === folder);

  if (!root) {
    const available = roots.map((r) => r.name).join(", ") || "none";
    throw new Error(
      `Unknown folder "${folder}". Connected folders: ${available}.`,
    );
  }

  return root;
};

export const fileTools = ({ roots }: Opts) => {
  const resolve = (folder: string, path?: string) =>
    resolveInRoot(findRoot(roots, folder), path);

  const folders = roots.map((root) => root.name).join(", ") || "none";

  const readMedia = async (
    folder: string,
    path: string,
    expect: "image" | "pdf",
  ) => {
    const file = await resolve(folder, path);
    const mediaType = getReadableMediaType(path);

    const matches =
      mediaType !== null &&
      (expect === "image" ? isImageMedia(mediaType) : isPdfMedia(mediaType));

    if (!matches) {
      const allowed =
        expect === "image"
          ? "an image (png, jpeg, gif, webp, svg)"
          : "a PDF";
      throw new Error(`"${path}" is not ${allowed}.`);
    }

    const info = await stat(file);

    if (info.size > MAX_MEDIA_SIZE) {
      const sizeInMB = (info.size / (1024 * 1024)).toFixed(2);
      throw new Error(
        `File is ${sizeInMB}MB, exceeding the ${MAX_MEDIA_SIZE / (1024 * 1024)}MB limit.`,
      );
    }

    const bytes = await readFile(file);
    const name = path.split(/[/\\]/).pop() || path;

    return {
      name,
      mediaType,
      size: info.size,
      base64: arrayBufferToBase64(bytes),
    };
  };

  return {
    list_folders: tool({
      title: "List Folders",
      description: "List the folders the user has connected to this session.",
      inputSchema: listFoldersInputSchema,
      outputSchema: listFoldersOutputSchema,
      execute: async () => roots.map((r) => ({ name: r.name, path: r.path })),
    }),

    list_folder: tool({
      title: "List Directory",
      description: `List the immediate contents of a directory, including hidden dotfiles. Connected folders: ${folders}.`,
      inputSchema: listFolderInputSchema,
      outputSchema: listFolderOutputSchema,
      execute: async ({ folder, path }) => {
        const entries = await readDir(await resolve(folder, path));
        return entries.map((entry) => ({
          name: entry.name,
          isFile: entry.isFile,
          isDirectory: entry.isDirectory,
          isSymlink: entry.isSymlink,
        }));
      },
    }),

    search_files: tool({
      title: "Search Files",
      description: `Find files by name using a glob, e.g. "**/*.ts". Skips hidden, ignored and binary files. Connected folders: ${folders}.`,
      inputSchema: searchFilesInputSchema,
      outputSchema: searchFilesOutputSchema,
      execute: async ({ folder, glob, limit }) =>
        searchFiles(findRoot(roots, folder).path, glob, limit),
    }),

    grep_files: tool({
      title: "Search Contents",
      description: `Search file contents with a regular expression. Skips hidden, ignored and binary files. Connected folders: ${folders}.`,
      inputSchema: grepFilesInputSchema,
      outputSchema: grepFilesOutputSchema,
      execute: async ({ folder, pattern, glob, caseSensitive, limit }) =>
        grepFiles(findRoot(roots, folder).path, pattern, {
          glob,
          caseSensitive,
          limit,
        }),
    }),

    list_tree: tool({
      title: "List Tree",
      description: `Recursively list a directory tree to a fixed depth. Skips hidden, ignored and binary files. Connected folders: ${folders}.`,
      inputSchema: listTreeInputSchema,
      outputSchema: listTreeOutputSchema,
      execute: async ({ folder, path, depth, limit }) =>
        listTree(
          path ? await resolve(folder, path) : findRoot(roots, folder).path,
          depth,
          limit,
        ),
    }),

    read_file: tool({
      title: "Read File",
      description: `Read a UTF-8 text file, or a line range via offset/limit (both 1-based). Connected folders: ${folders}.`,
      inputSchema: readFileInputSchema,
      outputSchema: readFileOutputSchema,
      execute: async ({ folder, path, offset, limit }) => {
        const text = await readTextFile(await resolve(folder, path));

        // Normalize CRLF/CR to LF so Windows files read cleanly. The edit and
        // write paths are what restore a file's own line endings.
        const normalized = text.replace(/\r\n?/g, "\n");
        const lines = normalized.split("\n");
        const totalLines = normalized.endsWith("\n")
          ? lines.length - 1
          : lines.length;
        const startLine = Math.max(1, offset ?? 1);
        const endLine = limit
          ? Math.min(totalLines, startLine - 1 + limit)
          : totalLines;

        return {
          content: lines.slice(startLine - 1, endLine).join("\n"),
          startLine,
          totalLines,
          truncated: startLine > 1 || endLine < totalLines,
        };
      },
    }),

    read_image: tool({
      title: "Read Image",
      description: `Read an image file so you can see it. Use this instead of read_file for images (png, jpeg, gif, webp, svg). Connected folders: ${folders}.`,
      inputSchema: readMediaInputSchema,
      outputSchema: mediaOutputSchema,
      execute: async ({ folder, path }) => readMedia(folder, path, "image"),
      toModelOutput: ({ output }) => ({
        type: "content" as const,
        value: [
          {
            type: "text" as const,
            text: `${output.name} (${output.mediaType}, ${output.size} bytes)`,
          },
          {
            type: "file" as const,
            mediaType: output.mediaType,
            data: { type: "data" as const, data: output.base64 },
          },
        ],
      }),
    }),

    read_pdf: tool({
      title: "Read PDF",
      description: `Read a PDF file so you can see its contents. Use this instead of read_file for PDFs. Connected folders: ${folders}.`,
      inputSchema: readMediaInputSchema,
      outputSchema: mediaOutputSchema,
      execute: async ({ folder, path }) => readMedia(folder, path, "pdf"),
      toModelOutput: ({ output }) => ({
        type: "content" as const,
        value: [
          {
            type: "text" as const,
            text: `${output.name} (${output.mediaType}, ${output.size} bytes)`,
          },
          {
            type: "file" as const,
            mediaType: output.mediaType,
            filename: output.name,
            data: { type: "data" as const, data: output.base64 },
          },
        ],
      }),
    }),

    stat: tool({
      title: "Stat Path",
      description: `Get metadata for a file or directory. Connected folders: ${folders}.`,
      inputSchema: statInputSchema,
      outputSchema: statOutputSchema,
      execute: async ({ folder, path }) => {
        const info = await stat(await resolve(folder, path));
        return {
          isFile: info.isFile,
          isDirectory: info.isDirectory,
          isSymlink: info.isSymlink,
          size: info.size,
          mtime: info.mtime ? info.mtime.getTime() : null,
          readonly: info.readonly,
        };
      },
    }),

    write_file: writeTool({
      title: "Write File",
      description: `Write text to a file, creating it if needed. Overwrites unless append is true. Parent directories must exist (use make_dir). Connected folders: ${folders}.`,
      inputSchema: writeFileInputSchema,
      outputSchema: successOutputSchema,
      execute: async ({ folder, path, content, append }) => {
        await writeTextFile(await resolve(folder, path), content, {
          append: !!append,
        });
        return { success: true };
      },
    }),

    edit_file: writeTool({
      title: "Edit File",
      description: `Replace an exact string in a text file. Fails if old is absent, or appears more than once unless replaceAll is true. Connected folders: ${folders}.`,
      inputSchema: editFileInputSchema,
      outputSchema: editFileOutputSchema,
      execute: async ({ folder, path, old, new: replacement, replaceAll }) => {
        if (!old) throw new Error("`old` must not be empty.");

        const file = await resolve(folder, path);
        const content = await readTextFile(file);
        const count = content.split(old).length - 1;

        if (count === 0) {
          throw new Error("`old` was not found in the file.");
        }

        if (count > 1 && !replaceAll) {
          throw new Error(
            `\`old\` appears ${count} times. Add more context or set replaceAll to true.`,
          );
        }

        const updated = replaceAll
          ? content.split(old).join(replacement)
          : content.replace(old, replacement);

        await writeTextFile(file, updated);
        return { success: true, replacements: replaceAll ? count : 1 };
      },
    }),

    make_dir: writeTool({
      title: "Make Directory",
      description: `Create a directory, including any missing parents. Connected folders: ${folders}.`,
      inputSchema: makeDirInputSchema,
      outputSchema: successOutputSchema,
      execute: async ({ folder, path }) => {
        await mkdir(await resolve(folder, path), { recursive: true });
        return { success: true };
      },
    }),

    remove_path: writeTool({
      title: "Remove Path",
      description: `Delete a file or directory (directories are removed recursively). Connected folders: ${folders}.`,
      inputSchema: removePathInputSchema,
      outputSchema: successOutputSchema,
      execute: async ({ folder, path }) => {
        await remove(await resolve(folder, path), { recursive: true });
        return { success: true };
      },
    }),

    move_path: writeTool({
      title: "Move Path",
      description: `Rename or move a file or directory within the same folder. Connected folders: ${folders}.`,
      inputSchema: movePathInputSchema,
      outputSchema: successOutputSchema,
      execute: async ({ folder, from, to }) => {
        await rename(await resolve(folder, from), await resolve(folder, to));
        return { success: true };
      },
    }),

    copy_path: writeTool({
      title: "Copy Path",
      description: `Copy a file to a new location within the same folder. Connected folders: ${folders}.`,
      inputSchema: movePathInputSchema,
      outputSchema: successOutputSchema,
      execute: async ({ folder, from, to }) => {
        await copyFile(await resolve(folder, from), await resolve(folder, to));
        return { success: true };
      },
    }),
  };
};

export type FileToolName = keyof ReturnType<typeof fileTools>;
