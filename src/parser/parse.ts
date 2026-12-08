import { create, all, type MathNode } from 'mathjs';
import type { FunctionBundle, RealFn } from '../engine/types';

const math = create(all, { predictable: true });

export const ALLOWED_FUNCTIONS = [
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot',
  'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh',
  'exp', 'log', 'log10', 'sqrt', 'cbrt', 'abs',
];
const ALLOWED_SYMBOLS = new Set(['x', 'pi', 'e']);
const FUNC_SET = new Set(ALLOWED_FUNCTIONS);

export interface ParseOk {
  ok: true;
  /** Expression actually handed to math.js (after ln/log rewriting). */
  normalized: string;
  tex: string;
  derivativeTex: string | null;
  bundle: FunctionBundle;
}
export interface ParseErr {
  ok: false;
  error: string;
}
export type ParseResult = ParseOk | ParseErr;

/** User syntax -> math.js syntax. `ln` is natural log, `log` is base 10. */
export function normalize(text: string): string {
  return text
    .replace(/[−–]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/\*\*/g, '^')
    .replace(/\blog\s*\(/g, 'log10(')
    .replace(/\bln\s*\(/g, 'log(');
}

function numericDerivative(fn: RealFn): RealFn {
  return (x: number) => {
    const h = 6e-6 * Math.max(1, Math.abs(x));
    return (fn(x + h) - fn(x - h)) / (2 * h);
  };
}

function numericSecondDerivative(fn: RealFn): RealFn {
  return (x: number) => {
    const h = 1e-4 * Math.max(1, Math.abs(x));
    return (fn(x + h) - 2 * fn(x) + fn(x - h)) / (h * h);
  };
}

export { numericDerivative, numericSecondDerivative };

function toFn(node: MathNode): RealFn {
  const code = node.compile();
  const scope = { x: 0 };
  return (x: number) => {
    scope.x = x;
    try {
      const v = code.evaluate(scope);
      return typeof v === 'number' ? v : NaN;
    } catch {
      return NaN;
    }
  };
}

function friendlyParseError(raw: string, original: string): string {
  const m = /char (\d+)/.exec(raw);
  const pos = m ? Number(m[1]) : null;
  if (/Unexpected end of expression/i.test(raw)) {
    return 'The expression looks unfinished. Check for a missing number, operand or closing parenthesis.';
  }
  if (/Parenthesis \) expected/i.test(raw)) {
    return 'A closing parenthesis ")" is missing.';
  }
  if (/Unexpected operator/i.test(raw) || /Value expected/i.test(raw)) {
    return `There is an operator without a value${pos ? ` near character ${pos}` : ''}. For example, "2*+x" should be "2*x".`;
  }
  if (/Unexpected type of argument|Too many arguments/i.test(raw)) {
    return 'One of the functions received the wrong number of arguments. Each function takes one argument, e.g. sin(x).';
  }
  return `I could not read "${original}"${pos ? ` (problem near character ${pos})` : ''}. Use x as the variable, ^ for powers, and parentheses for function arguments, e.g. sin(x).`;
}

function unknownSymbolMessage(name: string, original: string): string {
  if (/^x{2,}$/.test(name)) {
    const k = name.length;
    return `I did not understand "${original}". "${name}" is not a variable. Did you mean "${Array(k).fill('x').join('*')}" or "x^${k}"?`;
  }
  for (const fn of ALLOWED_FUNCTIONS.concat(['ln'])) {
    if (name.startsWith(fn) && name.length > fn.length) {
      const rest = name.slice(fn.length);
      return `I did not understand "${name}". Function arguments need parentheses: did you mean "${fn}(${rest})"?`;
    }
  }
  if (/^x/.test(name)) {
    return `I did not understand "${name}". Put an operator between terms, e.g. "x*${name.slice(1)}".`;
  }
  return `Unknown name "${name}". Use x as the variable, the constants pi and e, and functions like sin, cos, exp, ln, sqrt, abs.`;
}

export function compileFunction(text: string): ParseResult {
  const original = (text ?? '').trim();
  if (!original) return { ok: false, error: 'Type a function of x, for example (x-2)^2.' };
  if (original.length > 400) return { ok: false, error: 'That expression is too long (400 characters max).' };
  const normalized = normalize(original);

  let node: MathNode;
  try {
    node = math.parse(normalized);
  } catch (e) {
    return { ok: false, error: friendlyParseError(e instanceof Error ? e.message : String(e), original) };
  }

  // Walk the tree: only a small safe subset of node types and names is allowed.
  let problem: string | null = null;
  node.traverse((n: MathNode, _path: string, parent: MathNode | null) => {
    if (problem) return;
    switch (n.type) {
      case 'ConstantNode':
      case 'OperatorNode':
      case 'ParenthesisNode':
        return;
      case 'FunctionNode': {
        const name = (n as unknown as { fn: { name: string } }).fn.name;
        if (!FUNC_SET.has(name)) {
          problem = `"${name}" is not a supported function. Supported: ${ALLOWED_FUNCTIONS.filter((f) => f !== 'log10').join(', ')}, ln.`;
        } else if ((n as unknown as { args: MathNode[] }).args.length !== 1) {
          problem = `${name === 'log10' ? 'log' : name}() takes exactly one argument, e.g. ${name === 'log10' ? 'log' : name}(x).`;
        }
        return;
      }
      case 'SymbolNode': {
        const name = (n as unknown as { name: string }).name;
        if (parent && parent.type === 'FunctionNode' && (parent as unknown as { fn: MathNode }).fn === n) return;
        if (!ALLOWED_SYMBOLS.has(name)) problem = unknownSymbolMessage(name, original);
        return;
      }
      default:
        problem = `This app only handles plain formulas in x. "${original}" contains something else (${n.type.replace('Node', '').toLowerCase()}).`;
    }
  });
  if (problem) return { ok: false, error: problem };

  const f = toFn(node);

  // Derivatives: symbolic first, numerical fallback.
  let df: RealFn;
  let d2f: RealFn;
  let derivativeSource: 'symbolic' | 'numerical' = 'symbolic';
  let derivativeTex: string | null = null;
  try {
    const d1 = math.derivative(node, 'x');
    df = toFn(d1);
    derivativeTex = d1.toTex({ parenthesis: 'auto', implicit: 'hide' });
    try {
      const d2 = math.derivative(d1, 'x');
      d2f = toFn(d2);
    } catch {
      d2f = numericDerivative(df);
    }
  } catch {
    derivativeSource = 'numerical';
    df = numericDerivative(f);
    d2f = numericSecondDerivative(f);
  }

  let tex: string;
  try {
    tex = node.toTex({ parenthesis: 'keep', implicit: 'hide' });
  } catch {
    tex = original;
  }

  return { ok: true, normalized, tex, derivativeTex, bundle: { f, df, d2f, derivativeSource } };
}

/** Coefficients high -> low degree, e.g. [1, -4, 4] -> "x^2 - 4x + 4". */
export function polyToExpr(coeffs: number[]): string {
  const deg = coeffs.length - 1;
  const terms: string[] = [];
  coeffs.forEach((raw, i) => {
    const c = Number(raw);
    if (!Number.isFinite(c) || c === 0) return;
    const p = deg - i;
    const abs = Math.abs(c);
    const sign = c < 0 ? '-' : '+';
    let coef = p > 0 && abs === 1 ? '' : String(abs);
    const xs = p === 0 ? '' : p === 1 ? 'x' : `x^${p}`;
    if (coef && xs) coef += '*';
    terms.push(`${sign} ${coef}${xs}`);
  });
  if (terms.length === 0) return '0';
  let s = terms.join(' ');
  s = s.startsWith('+ ') ? s.slice(2) : '-' + s.slice(2);
  return s;
}

/** Try to turn an expression into polynomial coefficients (high -> low). Null when not a polynomial of degree 1..10. */
export function exprToPoly(text: string): number[] | null {
  try {
    const r = math.rationalize(normalize(text), {}, true) as unknown as { coefficients: number[]; denominator: unknown; variables: string[] };
    if (r.denominator) return null;
    if (r.variables.length > 1 || (r.variables.length === 1 && r.variables[0] !== 'x')) return null;
    const c = r.coefficients.map(Number);
    if (c.length < 2 || c.length > 11 || c.some((v) => !Number.isFinite(v))) return null;
    return c.reverse();
  } catch {
    return null;
  }
}
