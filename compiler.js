// ═══════════════════════════════════════════════════════
//  LEXER
// ═══════════════════════════════════════════════════════
const TT = {
  INTEGER: 'INTEGER', BOOLEAN: 'BOOLEAN', STRING: 'STRING', IDENTIFIER: 'IDENTIFIER',
  VAR: 'VAR', IF: 'IF', ELSE: 'ELSE', WHILE: 'WHILE', PRINT: 'PRINT',
  TRUE: 'TRUE', FALSE: 'FALSE', AND: 'AND', OR: 'OR', NOT: 'NOT',
  PLUS: 'PLUS', MINUS: 'MINUS', STAR: 'STAR', SLASH: 'SLASH',
  ASSIGN: 'ASSIGN', EQ: 'EQ', NEQ: 'NEQ', LT: 'LT', GT: 'GT', LTE: 'LTE', GTE: 'GTE',
  LPAREN: 'LPAREN', RPAREN: 'RPAREN', LBRACE: 'LBRACE', RBRACE: 'RBRACE',
  SEMICOLON: 'SEMICOLON', EOF: 'EOF'
};
const KEYWORDS = {
  var: TT.VAR, if: TT.IF, else: TT.ELSE, while: TT.WHILE, print: TT.PRINT,
  true: TT.TRUE, false: TT.FALSE, and: TT.AND, or: TT.OR, not: TT.NOT
};

class LexerError extends Error { }
class ParseError extends Error { }
class SemanticError extends Error { }

class Token {
  constructor(type, value, line) { this.type = type; this.value = value; this.line = line; }
}

class Lexer {
  constructor(src) { this.src = src; this.pos = 0; this.line = 1; }
  err(m) { throw new LexerError(`[Baris ${this.line}] Lexer Error: ${m}`); }
  peek(o = 0) { return this.src[this.pos + (o || 0)]; }
  advance() {
    const c = this.src[this.pos++];
    if (c === '\n') this.line++;
    return c;
  }
  skipWS() { while (this.pos < this.src.length && ' \t\r\n'.includes(this.src[this.pos])) this.advance(); }
  skipComment() { while (this.pos < this.src.length && this.src[this.pos] !== '\n') this.advance(); }
  readInt() {
    let s = this.pos;
    while (this.pos < this.src.length && /\d/.test(this.src[this.pos])) this.advance();
    return parseInt(this.src.slice(s, this.pos));
  }
  readIdent() {
    let s = this.pos;
    while (this.pos < this.src.length && /[\w]/.test(this.src[this.pos])) this.advance();
    return this.src.slice(s, this.pos);
  }
  readStr() {
    this.advance();
    let s = this.pos;
    while (this.pos < this.src.length && this.src[this.pos] !== '"') {
      if (this.src[this.pos] === '\n') this.err('String tidak ditutup');
      this.advance();
    }
    if (this.pos >= this.src.length) this.err('String tidak ditutup');
    const v = this.src.slice(s, this.pos);
    this.advance();
    return v;
  }
  tokenize() {
    const toks = [];
    while (this.pos < this.src.length) {
      this.skipWS();
      if (this.pos >= this.src.length) break;
      if (this.peek() === '/' && this.peek(1) === '/') { this.skipComment(); continue; }
      const ln = this.line, c = this.peek();
      if (/\d/.test(c)) { toks.push(new Token(TT.INTEGER, this.readInt(), ln)); continue; }
      if (/[a-zA-Z_]/.test(c)) {
        const id = this.readIdent(), kw = KEYWORDS[id];
        if (kw === TT.TRUE) toks.push(new Token(TT.BOOLEAN, true, ln));
        else if (kw === TT.FALSE) toks.push(new Token(TT.BOOLEAN, false, ln));
        else if (kw) toks.push(new Token(kw, id, ln));
        else toks.push(new Token(TT.IDENTIFIER, id, ln));
        continue;
      }
      if (c === '"') { toks.push(new Token(TT.STRING, this.readStr(), ln)); continue; }
      this.advance();
      if (c === '+') toks.push(new Token(TT.PLUS, '+', ln));
      else if (c === '-') toks.push(new Token(TT.MINUS, '-', ln));
      else if (c === '*') toks.push(new Token(TT.STAR, '*', ln));
      else if (c === '/') toks.push(new Token(TT.SLASH, '/', ln));
      else if (c === '(') toks.push(new Token(TT.LPAREN, '(', ln));
      else if (c === ')') toks.push(new Token(TT.RPAREN, ')', ln));
      else if (c === '{') toks.push(new Token(TT.LBRACE, '{', ln));
      else if (c === '}') toks.push(new Token(TT.RBRACE, '}', ln));
      else if (c === ';') toks.push(new Token(TT.SEMICOLON, ';', ln));
      else if (c === '=') {
        if (this.peek() === '=') { this.advance(); toks.push(new Token(TT.EQ, '==', ln)); }
        else toks.push(new Token(TT.ASSIGN, '=', ln));
      }
      else if (c === '!') {
        if (this.peek() === '=') { this.advance(); toks.push(new Token(TT.NEQ, '!=', ln)); }
        else this.err("Karakter '!' harus diikuti '='");
      }
      else if (c === '<') {
        if (this.peek() === '=') { this.advance(); toks.push(new Token(TT.LTE, '<=', ln)); }
        else toks.push(new Token(TT.LT, '<', ln));
      }
      else if (c === '>') {
        if (this.peek() === '=') { this.advance(); toks.push(new Token(TT.GTE, '>=', ln)); }
        else toks.push(new Token(TT.GT, '>', ln));
      }
      else this.err(`Karakter tidak dikenal: '${c}'`);
    }
    toks.push(new Token(TT.EOF, null, this.line));
    return toks;
  }
}

// ═══════════════════════════════════════════════════════
//  AST NODES
// ═══════════════════════════════════════════════════════
const N = {
  Program: (s) => ({ t: 'Program', statements: s }),
  Block: (s) => ({ t: 'Block', statements: s }),
  VarDecl: (name, expr, line) => ({ t: 'VarDecl', name, expr, line }),
  Assign: (name, expr, line) => ({ t: 'Assign', name, expr, line }),
  If: (cond, then_, else_, line) => ({ t: 'If', condition: cond, then_block: then_, else_block: else_, line }),
  While: (cond, body, line) => ({ t: 'While', condition: cond, body, line }),
  Print: (expr, line) => ({ t: 'Print', expr, line }),
  BinOp: (l, op, r, line) => ({ t: 'BinOp', left: l, op, right: r, line }),
  UnaryOp: (op, operand, line) => ({ t: 'UnaryOp', op, operand, line }),
  IntLit: (v, line) => ({ t: 'IntLit', value: v, line }),
  BoolLit: (v, line) => ({ t: 'BoolLit', value: v, line }),
  StrLit: (v, line) => ({ t: 'StrLit', value: v, line }),
  Ident: (name, line) => ({ t: 'Ident', name, line }),
};

// ═══════════════════════════════════════════════════════
//  PARSER
// ═══════════════════════════════════════════════════════
class Parser {
  constructor(toks) { this.toks = toks; this.pos = 0; }
  err(m) { const t = this.cur(); throw new ParseError(`[Baris ${t.line}] Parse Error: ${m}`); }
  cur() { return this.toks[this.pos]; }
  adv() { const t = this.toks[this.pos]; if (this.pos < this.toks.length - 1) this.pos++; return t; }
  expect(tt) {
    const t = this.cur();
    if (t.type !== tt) this.err(`Diharapkan '${tt}', dapat '${t.type}' ('${t.value}')`);
    return this.adv();
  }
  parse() {
    const s = [];
    while (this.cur().type !== TT.EOF) s.push(this.parseStmt());
    return N.Program(s);
  }
  parseStmt() {
    const t = this.cur();
    if (t.type === TT.VAR) return this.parseVarDecl();
    if (t.type === TT.IF) return this.parseIf();
    if (t.type === TT.WHILE) return this.parseWhile();
    if (t.type === TT.PRINT) return this.parsePrint();
    if (t.type === TT.IDENTIFIER) return this.parseAssign();
    if (t.type === TT.LBRACE) return this.parseBlock();
    this.err(`Statement tidak dikenal: '${t.value}'`);
  }
  parseVarDecl() {
    const ln = this.cur().line; this.expect(TT.VAR);
    const name = this.expect(TT.IDENTIFIER).value;
    this.expect(TT.ASSIGN); const expr = this.parseExpr(); this.expect(TT.SEMICOLON);
    return N.VarDecl(name, expr, ln);
  }
  parseAssign() {
    const ln = this.cur().line, name = this.expect(TT.IDENTIFIER).value;
    this.expect(TT.ASSIGN); const expr = this.parseExpr(); this.expect(TT.SEMICOLON);
    return N.Assign(name, expr, ln);
  }
  parseIf() {
    const ln = this.cur().line; this.expect(TT.IF);
    this.expect(TT.LPAREN); const cond = this.parseExpr(); this.expect(TT.RPAREN);
    const then_ = this.parseBlock();
    let else_ = null;
    if (this.cur().type === TT.ELSE) {
      this.adv();
      else_ = this.cur().type === TT.IF ? N.Block([this.parseIf()]) : this.parseBlock();
    }
    return N.If(cond, then_, else_, ln);
  }
  parseWhile() {
    const ln = this.cur().line; this.expect(TT.WHILE);
    this.expect(TT.LPAREN); const cond = this.parseExpr(); this.expect(TT.RPAREN);
    return N.While(cond, this.parseBlock(), ln);
  }
  parsePrint() {
    const ln = this.cur().line; this.expect(TT.PRINT);
    this.expect(TT.LPAREN); const expr = this.parseExpr(); this.expect(TT.RPAREN);
    this.expect(TT.SEMICOLON);
    return N.Print(expr, ln);
  }
  parseBlock() {
    this.expect(TT.LBRACE); const s = [];
    while (this.cur().type !== TT.RBRACE && this.cur().type !== TT.EOF) s.push(this.parseStmt());
    this.expect(TT.RBRACE);
    return N.Block(s);
  }
  parseExpr() { return this.parseOr(); }
  parseOr() {
    let l = this.parseAnd();
    while (this.cur().type === TT.OR) { const ln = this.cur().line; this.adv(); l = N.BinOp(l, 'or', this.parseAnd(), ln); }
    return l;
  }
  parseAnd() {
    let l = this.parseEq();
    while (this.cur().type === TT.AND) { const ln = this.cur().line; this.adv(); l = N.BinOp(l, 'and', this.parseEq(), ln); }
    return l;
  }
  parseEq() {
    let l = this.parseCmp();
    while ([TT.EQ, TT.NEQ].includes(this.cur().type)) { const ln = this.cur().line, op = this.adv().value; l = N.BinOp(l, op, this.parseCmp(), ln); }
    return l;
  }
  parseCmp() {
    let l = this.parseAdd();
    while ([TT.LT, TT.GT, TT.LTE, TT.GTE].includes(this.cur().type)) { const ln = this.cur().line, op = this.adv().value; l = N.BinOp(l, op, this.parseAdd(), ln); }
    return l;
  }
  parseAdd() {
    let l = this.parseMul();
    while ([TT.PLUS, TT.MINUS].includes(this.cur().type)) { const ln = this.cur().line, op = this.adv().value; l = N.BinOp(l, op, this.parseMul(), ln); }
    return l;
  }
  parseMul() {
    let l = this.parseUnary();
    while ([TT.STAR, TT.SLASH].includes(this.cur().type)) { const ln = this.cur().line, op = this.adv().value; l = N.BinOp(l, op, this.parseUnary(), ln); }
    return l;
  }
  parseUnary() {
    if (this.cur().type === TT.MINUS) { const ln = this.cur().line; this.adv(); return N.UnaryOp('-', this.parseUnary(), ln); }
    if (this.cur().type === TT.NOT) { const ln = this.cur().line; this.adv(); return N.UnaryOp('not', this.parseUnary(), ln); }
    return this.parsePrimary();
  }
  parsePrimary() {
    const t = this.cur();
    if (t.type === TT.INTEGER) { this.adv(); return N.IntLit(t.value, t.line); }
    if (t.type === TT.BOOLEAN) { this.adv(); return N.BoolLit(t.value, t.line); }
    if (t.type === TT.STRING) { this.adv(); return N.StrLit(t.value, t.line); }
    if (t.type === TT.IDENTIFIER) { this.adv(); return N.Ident(t.value, t.line); }
    if (t.type === TT.LPAREN) { this.adv(); const e = this.parseExpr(); this.expect(TT.RPAREN); return e; }
    this.err(`Token tidak terduga dalam ekspresi: '${t.value}'`);
  }
}

// ═══════════════════════════════════════════════════════
//  SEMANTIC ANALYZER
// ═══════════════════════════════════════════════════════
class SymTable {
  constructor(parent = null, name = 'global') { this.syms = {}; this.parent = parent; this.name = name; }
  declare(n, line) {
    if (n in this.syms) throw new SemanticError(`[Baris ${line}] Variabel '${n}' sudah dideklarasikan di scope '${this.name}'`);
    this.syms[n] = { line };
  }
  lookup(n, line) {
    if (n in this.syms) return true;
    if (this.parent) return this.parent.lookup(n, line);
    throw new SemanticError(`[Baris ${line}] Variabel '${n}' belum dideklarasikan`);
  }
}

class Analyzer {
  constructor() { this.scope = new SymTable(null, 'global'); }
  enter(n) { this.scope = new SymTable(this.scope, n); }
  exit() { this.scope = this.scope.parent; }
  analyze(node) {
    const m = `an_${node.t}`;
    if (this[m]) this[m](node);
  }
  an_Program(n) { n.statements.forEach(s => this.analyze(s)); }
  an_VarDecl(n) { this.analyze(n.expr); this.scope.declare(n.name, n.line); }
  an_Assign(n) { this.scope.lookup(n.name, n.line); this.analyze(n.expr); }
  an_If(n) {
    this.analyze(n.condition);
    this.enter('if-then'); this.analyze(n.then_block); this.exit();
    if (n.else_block) { this.enter('if-else'); this.analyze(n.else_block); this.exit(); }
  }
  an_While(n) { this.analyze(n.condition); this.enter('while'); this.analyze(n.body); this.exit(); }
  an_Print(n) { this.analyze(n.expr); }
  an_Block(n) { n.statements.forEach(s => this.analyze(s)); }
  an_BinOp(n) { this.analyze(n.left); this.analyze(n.right); }
  an_UnaryOp(n) { this.analyze(n.operand); }
  an_Ident(n) { this.scope.lookup(n.name, n.line); }
  an_IntLit() { } an_BoolLit() { } an_StrLit() { }
}

// ═══════════════════════════════════════════════════════
//  CODE GENERATOR  (→ Python)
// ═══════════════════════════════════════════════════════
class CodeGen {
  constructor() { this.lvl = 0; this.out = []; }
  ind() { return '    '.repeat(this.lvl); }
  emit(s) { this.out.push(this.ind() + s); }
  blank() { this.out.push(''); }
  gen(node) {
    this.emit('# =============================================');
    this.emit('# Kode hasil kompilasi MiniLang Compiler');
    this.emit('# =============================================');
    this.blank();
    node.statements.forEach(s => this.genStmt(s));
    return this.out.join('\n');
  }
  genStmt(n) {
    const m = `gs_${n.t}`;
    if (this[m]) this[m](n);
  }
  gs_Block(n) { n.statements.forEach(s => this.genStmt(s)); }
  gs_VarDecl(n) { this.emit(`${n.name} = ${this.ge(n.expr)}`); }
  gs_Assign(n) { this.emit(`${n.name} = ${this.ge(n.expr)}`); }
  gs_Print(n) { this.emit(`print(${this.ge(n.expr)})`); }
  gs_If(n) {
    this.emit(`if ${this.ge(n.condition)}:`);
    this.lvl++;
    if (n.then_block.statements.length) this.gs_Block(n.then_block); else this.emit('pass');
    this.lvl--;
    if (n.else_block) {
      this.emit('else:');
      this.lvl++;
      if (n.else_block.statements.length) this.gs_Block(n.else_block); else this.emit('pass');
      this.lvl--;
    }
  }
  gs_While(n) {
    this.emit(`while ${this.ge(n.condition)}:`);
    this.lvl++;
    if (n.body.statements.length) this.gs_Block(n.body); else this.emit('pass');
    this.lvl--;
  }
  ge(n) {
    if (n.t === 'IntLit') return String(n.value);
    if (n.t === 'BoolLit') return n.value ? 'True' : 'False';
    if (n.t === 'StrLit') return `"${n.value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    if (n.t === 'Ident') return n.name;
    if (n.t === 'BinOp') return `(${this.ge(n.left)} ${n.op} ${this.ge(n.right)})`;
    if (n.t === 'UnaryOp') return n.op === '-' ? `(-${this.ge(n.operand)})` : `(not ${this.ge(n.operand)})`;
    return '';
  }
}

// ═══════════════════════════════════════════════════════
//  INTERPRETER  (run Python-like output in JS)
// ═══════════════════════════════════════════════════════
function evalAST(node, env = {}) {
  const outputs = [];
  function ev(n, sc) {
    if (n.t === 'Program' || n.t === 'Block') {
      n.statements.forEach(s => ev(s, sc)); return;
    }
    if (n.t === 'VarDecl') { sc[n.name] = ev(n.expr, sc); return; }
    if (n.t === 'Assign') {
      // walk up to find where it's declared
      let s = sc;
      while (s && !(n.name in s.__own__ || {})) {
        if (n.name in s) { s[n.name] = ev(n.expr, sc); return; }
        s = s.__parent__;
      }
      sc[n.name] = ev(n.expr, sc);
      return;
    }
    if (n.t === 'Print') { const v = ev(n.expr, sc); outputs.push(v === true ? 'True' : v === false ? 'False' : String(v)); return; }
    if (n.t === 'If') {
      const child = Object.create(sc);
      if (ev(n.condition, sc)) ev(n.then_block, child);
      else if (n.else_block) ev(n.else_block, child);
      return;
    }
    if (n.t === 'While') {
      let guard = 0;
      while (ev(n.condition, sc)) {
        if (++guard > 10000) { outputs.push('[Error: loop melebihi 10000 iterasi]'); break; }
        const child = Object.create(sc);
        ev(n.body, child);
      }
      return;
    }
    if (n.t === 'IntLit') return n.value;
    if (n.t === 'BoolLit') return n.value;
    if (n.t === 'StrLit') return n.value;
    if (n.t === 'Ident') {
      let s = sc;
      while (s) { if (n.name in s && Object.prototype.hasOwnProperty.call(s, n.name)) return s[n.name]; s = Object.getPrototypeOf(s); }
      return undefined;
    }
    if (n.t === 'BinOp') {
      const l = ev(n.left, sc), r = ev(n.right, sc);
      switch (n.op) {
        case '+': return l + r; case '-': return l - r;
        case '*': return l * r; case '/': return Math.trunc(l / r);
        case '==': return l === r; case '!=': return l !== r;
        case '<': return l < r; case '>': return l > r;
        case '<=': return l <= r; case '>=': return l >= r;
        case 'and': return l && r; case 'or': return l || r;
      }
    }
    if (n.t === 'UnaryOp') {
      const v = ev(n.operand, sc);
      return n.op === '-' ? -v : !v;
    }
  }
  ev(node, env);
  return outputs;
}

// ═══════════════════════════════════════════════════════
//  EDITOR UTILITIES
// ═══════════════════════════════════════════════════════
const editor = document.getElementById('editor');
const lineNumbers = document.getElementById('lineNumbers');

function updateLineNumbers() {
  const lines = editor.value.split('\n').length;
  lineNumbers.innerHTML = Array.from({ length: lines }, (_, i) => i + 1).join('<br>');
}

function syncScroll() {
  lineNumbers.scrollTop = editor.scrollTop;
}

editor.addEventListener('input', updateLineNumbers);
editor.addEventListener('scroll', syncScroll);
editor.addEventListener('keydown', e => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = editor.selectionStart, end = editor.selectionEnd;
    editor.value = editor.value.substring(0, s) + '    ' + editor.value.substring(end);
    editor.selectionStart = editor.selectionEnd = s + 4;
    updateLineNumbers();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runCompile();
});
editor.addEventListener('keyup', () => {
  const lines = editor.value.substr(0, editor.selectionStart).split('\n');
  document.getElementById('cursorPos').textContent = `${lines.length}:${lines[lines.length - 1].length + 1}`;
});

// ═══════════════════════════════════════════════════════
//  TABS
// ═══════════════════════════════════════════════════════
function switchTab(id) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('panel-' + id).classList.add('active');
  document.getElementById('tab-' + id).classList.add('active');
}

// ═══════════════════════════════════════════════════════
//  AST RENDERER
// ═══════════════════════════════════════════════════════
function renderAST(node) {
  const LABELS = {
    Program: 'Program', Block: 'Block', VarDecl: 'VarDecl', Assign: 'Assign',
    If: 'If', While: 'While', Print: 'Print', BinOp: 'BinOp', UnaryOp: 'UnaryOp',
    IntLit: 'IntLiteral', BoolLit: 'BoolLiteral', StrLit: 'StrLiteral', Ident: 'Identifier'
  };
  function nodeToHTML(n, depth = 0) {
    const label = LABELS[n.t] || n.t;
    let detail = '', children = [];
    if (n.t === 'VarDecl' || n.t === 'Assign') { detail = n.name; children = [n.expr]; }
    else if (n.t === 'Ident') { detail = n.name; }
    else if (n.t === 'IntLit') { detail = String(n.value); }
    else if (n.t === 'BoolLit') { detail = n.value ? 'true' : 'false'; }
    else if (n.t === 'StrLit') { detail = `"${n.value}"`; }
    else if (n.t === 'BinOp') { detail = n.op; children = [n.left, n.right]; }
    else if (n.t === 'UnaryOp') { detail = n.op; children = [n.operand]; }
    else if (n.t === 'If') { children = [n.condition, n.then_block, n.else_block].filter(Boolean); }
    else if (n.t === 'While') { children = [n.condition, n.body]; }
    else if (n.t === 'Print') { children = [n.expr]; }
    else if (n.t === 'Program' || n.t === 'Block') { children = n.statements; }
    const detailHTML = detail ? ` <span class="nval">${escHtml(detail)}</span>` : '';
    const lineHTML = n.line ? ` <span style="color:var(--text3);font-size:11px">:${n.line}</span>` : '';
    const childrenHTML = children.length
      ? `<div class="ast-children">${children.map(c => nodeToHTML(c, depth + 1)).join('')}</div>`
      : '';
    return `<div class="ast-node">
      <div class="ast-label"><span class="ast-conn">├─</span><span class="ntype">${label}</span>${detailHTML}${lineHTML}</div>
      ${childrenHTML}
    </div>`;
  }
  return `<div style="font-size:12.5px">${nodeToHTML(node)}</div>`;
}

// ═══════════════════════════════════════════════════════
//  SYNTAX HIGHLIGHTER (Python output)
// ═══════════════════════════════════════════════════════
function highlightPython(code) {
  return escHtml(code)
    .replace(/(#[^\n]*)/g, '<span class="py-cmt">$1</span>')
    .replace(/\b(if|else|elif|while|and|or|not|True|False|print)\b/g, '<span class="py-kw">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="py-num">$1</span>')
    .replace(/"([^"]*)"/g, '<span class="py-str">"$1"</span>');
}

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ═══════════════════════════════════════════════════════
//  MAIN COMPILE
// ═══════════════════════════════════════════════════════
function runCompile() {
  const src = editor.value.trim();
  if (!src) return;

  const phaseLog = document.getElementById('phaseLog');
  const idleMsg = document.getElementById('idleMsg');
  const tokenBody = document.getElementById('tokenBody');
  const astView = document.getElementById('astView');
  const codegenView = document.getElementById('codegenView');
  const outputView = document.getElementById('outputView');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  idleMsg.style.display = 'none';
  phaseLog.style.display = 'block';
  phaseLog.innerHTML = '';

  let tokens = [], ast = null, pyCode = '';
  const phases = [
    {
      name: 'Lexer (Analisis Leksikal)', run: () => {
        const lx = new Lexer(src); tokens = lx.tokenize();
        const nonEof = tokens.filter(t => t.type !== TT.EOF);
        return `${nonEof.length} token ditemukan`;
      }
    },
    {
      name: 'Parser (Analisis Sintaksis)', run: () => {
        const pr = new Parser(tokens); ast = pr.parse();
        return `AST berhasil dibangun · ${ast.statements.length} statement`;
      }
    },
    {
      name: 'Semantic Analyzer', run: () => {
        const an = new Analyzer(); an.analyze(ast);
        return 'Tidak ada kesalahan semantik';
      }
    },
    {
      name: 'Code Generator (→ Python)', run: () => {
        const cg = new CodeGen(); pyCode = cg.gen(ast);
        const lines = pyCode.split('\n').length;
        return `${lines} baris kode Python dihasilkan`;
      }
    },
  ];

  let success = true;
  for (const phase of phases) {
    try {
      const msg = phase.run();
      phaseLog.innerHTML += phaseRow(true, phase.name, msg, phaseLog.children.length + 1);
    } catch (e) {
      success = false;
      phaseLog.innerHTML += phaseRow(false, phase.name, e.message, phaseLog.children.length + 1);
      break;
    }
  }

  // Update status bar
  const nonEof = tokens.filter(t => t.type !== TT.EOF);
  document.getElementById('statTokens').style.display = 'flex';
  document.getElementById('statTokenCount').textContent = `${nonEof.length} token`;
  if (ast) {
    document.getElementById('statStmts').style.display = 'flex';
    document.getElementById('statStmtCount').textContent = `${ast.statements.length} statement`;
  }

  statusDot.className = 'status-dot ' + (success ? 'status-ok' : 'status-err');
  statusText.textContent = success ? 'Kompilasi berhasil' : 'Kompilasi gagal';

  // TOKEN TABLE
  document.getElementById('cnt-tokens').textContent = nonEof.length;
  tokenBody.innerHTML = nonEof.map((t, i) => `
    <tr>
      <td class="tok-line" style="color:var(--text3)">${i + 1}</td>
      <td class="tok-type">${t.type}</td>
      <td class="tok-val">${escHtml(String(t.value ?? ''))}</td>
      <td class="tok-line">${t.line}</td>
    </tr>`).join('');

  // AST
  if (ast) astView.innerHTML = renderAST(ast);

  // CODEGEN
  if (pyCode) {
    codegenView.innerHTML = highlightPython(pyCode);
  } else {
    codegenView.innerHTML = '<span style="color:var(--text3)">// Kompilasi gagal — tidak ada kode yang dihasilkan</span>';
  }

  // RUN (interpreter)
  if (ast && success) {
    try {
      const out = evalAST(ast);
      outputView.innerHTML = out.length
        ? out.map(o => `<span>${escHtml(o)}</span>`).join('\n')
        : '<span style="color:var(--text3)">[Program berjalan tanpa output]</span>';
    } catch (e) {
      outputView.innerHTML = `<span style="color:var(--red)">[Runtime Error] ${escHtml(e.message)}</span>`;
    }
  } else {
    outputView.innerHTML = '<span style="color:var(--text3)">// Tidak ada output — kompilasi gagal</span>';
  }

  switchTab('phases');

  // Animate diagram
  animateDiagram(success);
}

function phaseRow(ok, name, msg, idx) {
  const style = `animation-delay:${(idx - 1) * 0.08}s`;
  if (ok) return `<div class="phase-row ok" style="${style}">
    <span class="phase-icon ok-icon">✓</span>
    <span class="phase-name">${name}</span>
    <span class="phase-msg ok-msg">${escHtml(msg)}</span>
  </div>`;
  return `<div class="phase-row err" style="${style}">
    <span class="phase-icon err-icon">✗</span>
    <span class="phase-name">${name}</span>
    <span class="phase-msg err-msg">${escHtml(msg)}</span>
  </div>`;
}

// ═══════════════════════════════════════════════════════
//  EXAMPLES
// ═══════════════════════════════════════════════════════
const EXAMPLES = {
  hello: `// Hello World — program paling sederhana
var nama = "MiniLang";
print("Halo, dunia!");
print("Selamat datang di");
print(nama);`,

  factorial: `// Menghitung faktorial dengan while loop
var n      = 7;
var hasil  = 1;
var i      = 1;

while (i <= n) {
    hasil = hasil * i;
    i     = i + 1;
}

print("Faktorial dari 7:");
print(hasil);`,

  fibonacci: `// Deret Fibonacci sampai N suku
var a    = 0;
var b    = 1;
var suku = 10;
var i    = 0;

print("Deret Fibonacci (10 suku):");

while (i < suku) {
    print(a);
    var tmp = a + b;
    a = b;
    b = tmp;
    i = i + 1;
}`,

  grade: `// Penilaian berdasarkan nilai ujian
var nilai = 82;

print("Nilai:");
print(nilai);

if (nilai >= 90) {
    print("Grade: A");
} else if (nilai >= 80) {
    print("Grade: B");
} else if (nilai >= 70) {
    print("Grade: C");
} else if (nilai >= 60) {
    print("Grade: D");
} else {
    print("Grade: E (Tidak Lulus)");
}

if (nilai >= 60) {
    print("Status: LULUS");
} else {
    print("Status: TIDAK LULUS");
}`,

  fizzbuzz: `// FizzBuzz klasik dari 1 sampai 20
var i = 1;
while (i <= 20) {
    var mod3 = i - (i / 3) * 3;
    var mod5 = i - (i / 5) * 5;
    if (mod3 == 0 and mod5 == 0) {
        print("FizzBuzz");
    } else if (mod3 == 0) {
        print("Fizz");
    } else if (mod5 == 0) {
        print("Buzz");
    } else {
        print(i);
    }
    i = i + 1;
}`,

  error_semantic: `// Contoh: Error Semantik
// Variabel 'z' tidak pernah dideklarasikan!

var x = 10;
var y = 20;
print(x + y);
print(z);    // <-- Error: z belum dideklarasikan`,

  error_syntax: `// Contoh: Error Sintaks
// Titik koma hilang pada baris 3!

var a = 5
var b = 10;
print(a + b);`,
};

function loadExample(key) {
  if (!key) return;
  editor.value = EXAMPLES[key] || '';
  updateLineNumbers();
  document.getElementById('exampleSelect').value = '';
  // auto compile
  runCompile();
}

// Init
updateLineNumbers();
editor.value = `// Selamat datang di MiniLang Compiler!
// Ctrl+Enter untuk kompilasi cepat.

var pesan = "Halo Dunia";
var angka = 42;

print(pesan);
print(angka);

if (angka > 40) {
    print("Angka lebih dari 40!");
}`;
updateLineNumbers();

// ═══════════════════════════════════════════════════════
//  DIAGRAM ANIMATION
// ═══════════════════════════════════════════════════════
function animateDiagram(success) {
  const phases = ['diag-lexer', 'diag-parser', 'diag-semantic', 'diag-icg', 'diag-optim', 'diag-codegen'];
  const sides = ['diag-symtable', 'diag-errorhandler'];

  // Reset all
  phases.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.classList.remove('active', 'error'); }
  });
  sides.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.classList.remove('active'); }
  });

  // Count how many phases succeeded from the phaseLog
  const phaseRows = document.querySelectorAll('#phaseLog .phase-row');
  let okCount = 0;
  let hasError = false;
  phaseRows.forEach(row => {
    if (row.classList.contains('ok')) okCount++;
    if (row.classList.contains('err')) hasError = true;
  });

  // Map compiler phases: 0=lexer, 1=parser, 2=semantic, 3=codegen
  // Our diagram has 6 boxes, map 4 phases to: lexer, parser, semantic, (icg+optim+codegen)
  const phaseMapping = [
    [0],      // Lexer → diag-lexer
    [1],      // Parser → diag-parser
    [2],      // Semantic → diag-semantic
    [3, 4, 5],  // CodeGen → diag-icg, diag-optim, diag-codegen
  ];

  let delay = 0;
  for (let i = 0; i < phaseRows.length; i++) {
    const isOk = phaseRows[i].classList.contains('ok');
    const diagIndices = phaseMapping[i] || [];
    diagIndices.forEach((idx, j) => {
      const el = document.getElementById(phases[idx]);
      if (el) {
        setTimeout(() => {
          el.classList.add(isOk ? 'active' : 'error');
        }, delay + j * 150);
      }
    });
    delay += diagIndices.length * 150 + 200;
  }

  // Activate side boxes
  setTimeout(() => {
    sides.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('active');
    });
  }, 300);
}
