/**
 * Local ESLint rule: ban the `useEffect` "hacks" we keep re-introducing.
 *
 * Effects exist to synchronize with external systems (DOM, subscriptions,
 * timers, imperative libraries). They are the wrong tool for reacting to a
 * value that already changed in React, which only produces stale reads and
 * extra renders. Two shapes are tell-tale signs of that mistake:
 *
 *   1. A "skip the first render" mount guard:
 *        useEffect(() => {
 *          if (!didMountRef.current) { didMountRef.current = true; return; }
 *          restart(...);
 *        }, [variant]);
 *
 *   2. Reacting to a previous value captured in a ref:
 *        useEffect(() => {
 *          if (prev.current !== value) { prev.current = value; doThing(); }
 *        }, [value]);
 *
 * Legitimate effects — DOM measurement, ResizeObserver, matchMedia, event
 * listeners, media elements, timers, async fetches that set state after an
 * `await`, and router→store synchronization — match neither shape and are left
 * alone. Nested functions (event handlers, promise callbacks) are not inspected.
 *
 * Direct `setState` synchronously in an effect is already covered by
 * `react-hooks/set-state-in-effect`; this rule covers the ref-based variants
 * that the built-in rule cannot see.
 */

const EFFECT_NAMES = new Set(["useEffect", "useLayoutEffect"]);

const isFunction = (node) =>
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression" ||
  node.type === "FunctionDeclaration";

const isEffectCall = (node) => {
  if (node.type !== "CallExpression") return false;
  const { callee } = node;
  if (callee.type === "Identifier") return EFFECT_NAMES.has(callee.name);
  // React.useEffect(...)
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return EFFECT_NAMES.has(callee.property.name);
  }
  return false;
};

const isCurrentMember = (node) =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.property.type === "Identifier" &&
  node.property.name === "current";

const bodyStatements = (consequent) =>
  consequent.type === "BlockStatement" ? consequent.body : [consequent];

const hasReturn = (consequent) =>
  bodyStatements(consequent).some((s) => s.type === "ReturnStatement");

const hasCurrentWrite = (consequent) =>
  bodyStatements(consequent).some((s) => {
    if (s.type !== "ExpressionStatement") return false;
    const expr = s.expression;
    return expr.type === "AssignmentExpression" && isCurrentMember(expr.left);
  });

const hasTrueCurrentWrite = (consequent) =>
  bodyStatements(consequent).some((s) => {
    if (s.type !== "ExpressionStatement") return false;
    const expr = s.expression;
    return (
      expr.type === "AssignmentExpression" &&
      isCurrentMember(expr.left) &&
      expr.right.type === "Literal" &&
      expr.right.value === true
    );
  });

/**
 * Walk an effect callback body without descending into nested functions, so
 * the checks only see work the effect itself performs on every run.
 */
const forEachEffectStatement = (rootBody, visit) => {
  const walk = (node) => {
    if (!node || typeof node.type !== "string") return;
    if (node !== rootBody && isFunction(node)) return;
    visit(node);
    for (const key of Object.keys(node)) {
      if (key === "parent") continue;
      const value = node[key];
      if (Array.isArray(value)) {
        for (const child of value) walk(child);
      } else if (value && typeof value.type === "string") {
        walk(value);
      }
    }
  };
  walk(rootBody);
};

const noUseEffectHacks = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Ban useEffect patterns that react to React state instead of an external system.",
    },
    schema: [],
    messages: {
      skipFirstMount:
        "Don't use a `didMount` ref to skip the first render; move the side effect into the handler that causes the change.",
      previousValueReaction:
        "Don't diff a previous value held in a ref inside an effect; run the side effect in the handler that changes the value.",
    },
  },
  create(context) {
    const checkNode = (node) => {
      if (node.type !== "IfStatement") return;
      const test = node.test;

      // `if (!ref.current) { ref.current = true; return; }`
      if (
        test.type === "UnaryExpression" &&
        test.operator === "!" &&
        isCurrentMember(test.argument) &&
        hasTrueCurrentWrite(node.consequent) &&
        hasReturn(node.consequent)
      ) {
        context.report({ node, messageId: "skipFirstMount" });
        return;
      }

      // `if (ref.current !== value) { ref.current = value; ... }`
      if (
        test.type === "BinaryExpression" &&
        (test.operator === "!==" ||
          test.operator === "!=" ||
          test.operator === "===" ||
          test.operator === "==") &&
        (isCurrentMember(test.left) || isCurrentMember(test.right)) &&
        hasCurrentWrite(node.consequent)
      ) {
        context.report({ node, messageId: "previousValueReaction" });
      }
    };

    return {
      CallExpression(node) {
        if (!isEffectCall(node)) return;
        const callback = node.arguments[0];
        if (
          !callback ||
          (callback.type !== "ArrowFunctionExpression" &&
            callback.type !== "FunctionExpression")
        ) {
          return;
        }
        forEachEffectStatement(callback.body, checkNode);
      },
    };
  },
};

export default {
  meta: { name: "no-useeffect-hacks" },
  rules: { "no-useeffect-hacks": noUseEffectHacks },
};
