import { RuleTester } from "eslint";
import plugin from "../eslint-rules/no-useeffect-hacks.js";

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
  },
});

tester.run("no-useeffect-hacks", plugin.rules["no-useeffect-hacks"], {
  valid: [
    // Subscribing to an external system.
    {
      code: `
        function C() {
          useEffect(() => {
            const onResize = () => measure();
            window.addEventListener("resize", onResize);
            return () => window.removeEventListener("resize", onResize);
          }, []);
        }
      `,
    },
    // Async fetch: state is set after the await, not synchronously.
    {
      code: `
        function C() {
          useEffect(() => {
            void (async () => {
              const data = await load();
              setData(data);
            })();
          }, []);
        }
      `,
    },
    // Reading a ref inside a nested handler is not the hack shape.
    {
      code: `
        function C() {
          useEffect(() => {
            const node = ref.current;
            const onClick = () => { ref.current = node; };
            window.addEventListener("click", onClick);
            return () => window.removeEventListener("click", onClick);
          }, []);
        }
      `,
    },
  ],
  invalid: [
    // Skip-the-first-render mount guard.
    {
      code: `
        function C() {
          useEffect(() => {
            if (!didMountRef.current) {
              didMountRef.current = true;
              return;
            }
            restart(variant);
          }, [variant]);
        }
      `,
      errors: [{ messageId: "skipFirstMount" }],
    },
    // Reacting to a previous value captured in a ref.
    {
      code: `
        function C() {
          useEffect(() => {
            if (prevRef.current !== value) {
              prevRef.current = value;
              doThing();
            }
          }, [value]);
        }
      `,
      errors: [{ messageId: "previousValueReaction" }],
    },
  ],
});
