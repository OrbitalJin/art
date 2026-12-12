import { createContext } from "react";

/**
 * When set, the rail is showing this one section as a peek: the peek's header
 * owns the label, so the disclosure body renders without a second one.
 */
export const RailPeekSection = createContext<string | null>(null);
