// Spotlight-style inline calculator for the menu's search box.
//
// The box is a general text field, so nothing typed there ever reaches eval():
// this is a hand-rolled tokenizer plus recursive-descent parser over the four
// arithmetic operations, parentheses, and unary sign.
//
// `.` is the only decimal separator. A `,` makes the expression not a
// calculation at all (no row appears) rather than a guess between the pt-BR
// decimal comma and the en-US thousands comma, which are indistinguishable.
//
// Thousands separators are not handled: `1.500` parses as one and a half. That
// is the same input a calculator takes, so the README tells people to write
// `1500`, but it does mean the dot is trusted where the comma is not.

function tokenize(text) {
  var tokens = []
  var i = 0

  while (i < text.length) {
    var c = text.charAt(i)

    if (c === " " || c === "\t") { i++; continue }

    if ((c >= "0" && c <= "9") || c === ".") {
      var start = i
      var dots = 0
      while (i < text.length) {
        var d = text.charAt(i)
        if (d >= "0" && d <= "9") { i++; continue }
        if (d === ".") { dots++; i++; continue }
        break
      }
      if (dots > 1) return null
      var value = Number(text.slice(start, i))
      if (!isFinite(value)) return null
      tokens.push({ t: "num", v: value })
      continue
    }

    if (c === "+" || c === "-" || c === "(" || c === ")") { tokens.push({ t: c }); i++; continue }
    if (c === "*" || c === "×") { tokens.push({ t: "*" }); i++; continue }
    if (c === "/" || c === "÷") { tokens.push({ t: "/" }); i++; continue }

    return null
  }

  return tokens
}

// Every parse function returns null for "not a valid expression"; callers test
// against null explicitly, since 0 is a perfectly good result.
function peek(state) {
  return state.i < state.tokens.length ? state.tokens[state.i].t : ""
}

function parseExpression(state) {
  var value = parseTerm(state)
  if (value === null) return null

  while (peek(state) === "+" || peek(state) === "-") {
    var op = state.tokens[state.i++].t
    var rhs = parseTerm(state)
    if (rhs === null) return null
    state.ops++
    value = op === "+" ? value + rhs : value - rhs
  }
  return value
}

function parseTerm(state) {
  var value = parseFactor(state)
  if (value === null) return null

  while (peek(state) === "*" || peek(state) === "/") {
    var op = state.tokens[state.i++].t
    var rhs = parseFactor(state)
    if (rhs === null) return null
    state.ops++
    value = op === "*" ? value * rhs : value / rhs
  }
  return value
}

function parseFactor(state) {
  var sign = 1
  while (peek(state) === "+" || peek(state) === "-") {
    if (state.tokens[state.i++].t === "-") sign = -sign
  }

  var value = parsePrimary(state)
  return value === null ? null : sign * value
}

function parsePrimary(state) {
  var token = state.i < state.tokens.length ? state.tokens[state.i] : null
  if (!token) return null

  if (token.t === "num") { state.i++; return token.v }

  if (token.t === "(") {
    state.i++
    var value = parseExpression(state)
    if (value === null || peek(state) !== ")") return null
    state.i++
    return value
  }

  return null
}

// Integers print as themselves. Everything else goes through 15 significant
// digits, which is where a double stops being trustworthy: that drops the
// float noise (0.1 + 0.2 reads as 0.3) while still keeping every digit the
// answer actually has. Number() removes the padding zeros toPrecision leaves.
function formatNumber(value) {
  if (value === Math.round(value) && Math.abs(value) < 1e15) return String(value)
  return String(Number(value.toPrecision(15)))
}

// Returns { text: "108000" } for an arithmetic query, null for anything else.
function evaluate(input) {
  var raw = String(input || "").trim()

  // An app or menu search never starts like a number, and a bare number is
  // not a calculation — both gates keep the row out of ordinary searches.
  if (!/^[0-9.(+\-]/.test(raw)) return null
  if (!/[+\-*\/×÷]/.test(raw.slice(1))) return null

  var tokens = tokenize(raw)
  if (!tokens || tokens.length === 0) return null

  var state = { tokens: tokens, i: 0, ops: 0 }
  var value = parseExpression(state)

  if (value === null || state.i !== tokens.length) return null
  if (state.ops === 0 || !isFinite(value)) return null

  return { text: formatNumber(value) }
}
