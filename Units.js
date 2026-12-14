.pragma library

// Table-driven unit conversion for the inline answer row.
//
// Every unit declares a factor to its dimension's base unit, so any pair within
// a dimension converts without a pairwise entry. Temperature is the exception:
// its scales are affine rather than proportional, so those three go through
// Kelvin instead of the factor table.
//
// Like Calc.js and Rates.js this is pure: no I/O, no clocks, no environment.

// Base units: 1 m, 1 kg, 1 l, 1 s, 1 byte, 1 m², 1 K.
var BASE = {
  length: {
    "mm": 0.001, "cm": 0.01, "dm": 0.1, "m": 1, "km": 1000,
    "in": 0.0254, "ft": 0.3048, "yd": 0.9144, "mi": 1609.344, "nmi": 1852
  },
  mass: {
    "mg": 0.000001, "g": 0.001, "kg": 1, "t": 1000,
    "oz": 0.028349523125, "lb": 0.45359237, "st": 6.35029318
  },
  volume: {
    "ml": 0.001, "cl": 0.01, "dl": 0.1, "l": 1, "m3": 1000,
    "tsp": 0.00492892159375, "tbsp": 0.01478676478125,
    "cup": 0.2365882365, "pt": 0.473176473, "qt": 0.946352946, "gal": 3.785411784
  },
  time: {
    "ms": 0.001, "s": 1, "m": 60, "min": 60, "h": 3600, "day": 86400, "wk": 604800
  },
  data: {
    "b": 1, "kb": 1000, "mb": 1000000, "gb": 1000000000, "tb": 1000000000000,
    "kib": 1024, "mib": 1048576, "gib": 1073741824, "tib": 1099511627776
  },
  area: {
    "m2": 1, "cm2": 0.0001, "km2": 1000000,
    "ft2": 0.09290304, "in2": 0.00064516, "acre": 4046.8564224, "ha": 10000
  },
  // Factors are unused: these convert through Kelvin (see toKelvin).
  temperature: { "k": 1, "c": 1, "f": 1 }
}

var DIMENSION_LABEL = {
  length: "length", mass: "mass", volume: "volume", time: "time",
  data: "data size", area: "area", temperature: "temperature"
}

// Spelled-out and plural forms. Anything already in BASE resolves directly.
var ALIASES = {
  "metre": "m", "meter": "m", "metres": "m", "meters": "m",
  "kilometre": "km", "kilometer": "km", "kilometres": "km", "kilometers": "km",
  "centimetre": "cm", "centimeter": "cm", "millimetre": "mm", "millimeter": "mm",
  "inch": "in", "inches": "in", "foot": "ft", "feet": "ft",
  "yard": "yd", "yards": "yd", "mile": "mi", "miles": "mi",
  "gram": "g", "grams": "g", "gramme": "g", "kilogram": "kg", "kilograms": "kg",
  "kilo": "kg", "kilos": "kg", "ounce": "oz", "ounces": "oz",
  "pound": "lb", "pounds": "lb", "lbs": "lb", "stone": "st", "tonne": "t",
  "tonnes": "t", "ton": "t", "tons": "t",
  "litre": "l", "liter": "l", "litres": "l", "liters": "l",
  "millilitre": "ml", "milliliter": "ml", "gallon": "gal", "gallons": "gal",
  "quart": "qt", "pint": "pt", "cups": "cup",
  "second": "s", "seconds": "s", "sec": "s", "secs": "s",
  "minute": "min", "minutes": "min", "mins": "min",
  "hour": "h", "hours": "h", "hr": "h", "hrs": "h",
  "days": "day", "week": "wk", "weeks": "wk",
  "byte": "b", "bytes": "b", "kilobyte": "kb", "megabyte": "mb",
  "gigabyte": "gb", "terabyte": "tb", "kibibyte": "kib", "mebibyte": "mib",
  "square metre": "m2", "sqm": "m2", "sqft": "ft2",
  "celsius": "c", "fahrenheit": "f", "kelvin": "k", "centigrade": "c",
  "hectare": "ha", "hectares": "ha", "acres": "acre"
}

var CONNECTOR = "(?:to|in|into|->|\u2192)"
var AMOUNT = "([+-]?(?:\\d{1,3}(?:[,\\u2009]\\d{3})+|\\d+)(?:\\.\\d+)?)"
var UNIT = "([A-Za-z\u00b0\u00b5][A-Za-z0-9\u00b0\u00b5\u00b2\u00b3]*)"

// <amount> <unit> <connector> <unit>, and the same with the unit first.
var PATTERNS = [
  new RegExp("^\\s*" + AMOUNT + "\\s*" + UNIT + "\\s*" + CONNECTOR + "\\s*" + UNIT + "\\s*$"),
  new RegExp("^\\s*" + UNIT + "\\s*" + AMOUNT + "\\s*" + CONNECTOR + "\\s*" + UNIT + "\\s*$")
]

function normalize(token) {
  var t = String(token || "").toLowerCase()
    .replace(/\u00b2/g, "2").replace(/\u00b3/g, "3").replace(/\u00b0/g, "")
    .replace(/\.$/, "")
  if (inBase(t)) return t
  if (ALIASES[t]) return ALIASES[t]
  // Live menus get typed "kgs" and "lbs"; fold a trailing plural when it helps.
  if (t.length > 2 && t.charAt(t.length - 1) === "s") {
    var singular = t.substring(0, t.length - 1)
    if (inBase(singular)) return singular
    if (ALIASES[singular]) return ALIASES[singular]
  }
  return t
}

function inBase(token) {
  for (var dim in BASE) if (BASE[dim][token] !== undefined) return true
  return false
}

// A token can belong to more than one dimension: "m" is metre or minute.
function candidates(token) {
  var t = normalize(token)
  var found = []
  for (var dim in BASE) {
    if (BASE[dim][t] !== undefined) found.push({ dim: dim, unit: t, factor: BASE[dim][t] })
  }
  return found
}

function parseAmount(text) {
  var cleaned = String(text || "").replace(/\u2009/g, "")
  // A comma is a decimal point in half of Europe and a thousands separator in
  // the other half. Neither reading is safe, so the amount is refused, exactly
  // as the currency converter and the calculator refuse it.
  if (cleaned.indexOf(",") !== -1) return null
  var value = Number(cleaned)
  return isFinite(value) ? value : null
}

// Grammar only: returns the amount and the two unit tokens as typed.
function parseQuery(input) {
  var text = String(input || "")
  if (!text.trim()) return null
  for (var i = 0; i < PATTERNS.length; i++) {
    var match = PATTERNS[i].exec(text)
    if (!match) continue
    var amount, first, second
    if (i === 0) { amount = match[1]; first = match[2]; second = match[3] }
    else { first = match[1]; amount = match[2]; second = match[3] }
    var value = parseAmount(amount)
    if (value === null) continue
    return { amount: value, a: first, b: second }
  }
  return null
}

function toKelvin(value, unit) {
  if (unit === "c") return value + 273.15
  if (unit === "f") return (value - 32) * 5 / 9 + 273.15
  return value
}

function fromKelvin(value, unit) {
  if (unit === "c") return value - 273.15
  if (unit === "f") return (value - 273.15) * 9 / 5 + 32
  return value
}

// Resolves both tokens against the shared dimension, then converts.
// Returns null when a side is not a unit at all; { mismatch: true } when both
// are units but measure different things (km -> ml).
function convert(parsed) {
  if (!parsed) return null
  var left = candidates(parsed.a)
  var right = candidates(parsed.b)
  if (!left.length || !right.length) return null

  for (var i = 0; i < left.length; i++) {
    for (var j = 0; j < right.length; j++) {
      if (left[i].dim !== right[j].dim) continue
      var a = left[i]
      var b = right[j]
      var value = a.dim === "temperature"
        ? fromKelvin(toKelvin(parsed.amount, a.unit), b.unit)
        : parsed.amount * a.factor / b.factor
      return { dim: a.dim, amount: parsed.amount, from: a.unit, to: b.unit, value: value }
    }
  }

  return {
    mismatch: true,
    from: left[0].unit,
    to: right[0].unit,
    fromDim: DIMENSION_LABEL[left[0].dim],
    toDim: DIMENSION_LABEL[right[0].dim]
  }
}

function decimalsFor(value, dim) {
  if (dim === "temperature") return 2
  var size = Math.abs(value)
  if (size === 0) return 2
  if (size >= 1000) return 0
  if (size >= 1) return 2
  if (size >= 0.01) return 4
  return 6
}

// "9.095e-13", without the trailing zeros toExponential pads in: "1e-9" rather
// than "1.000e-9".
function scientific(number) {
  return number.toExponential(3).replace(/\.?0+e/, "e")
}

// The ladder above floors at six decimals, and "1 b to tib" is 9.09e-13: the
// difference between a real answer and a printed zero, so anything that small
// is shown in scientific notation instead of being rounded away.
function fixedString(value, dim) {
  var number = Number(value)
  if (number !== 0 && Math.abs(number) < 1e-6) return scientific(number)
  return trimZeros(number.toFixed(decimalsFor(number, dim)))
}

function groupThousands(fixed) {
  var negative = fixed.charAt(0) === "-"
  var body = negative ? fixed.substring(1) : fixed
  var parts = body.split(".")
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u2009")
  return (negative ? "-" : "") + parts.join(".")
}

// "212.00" reads as noise on a units row; drop the zeros the precision bought.
function trimZeros(fixed) {
  if (fixed.indexOf(".") === -1) return fixed
  return fixed.replace(/0+$/, "").replace(/\.$/, "")
}

// Friendly rendering of the token: "m2" -> "m²", "c" -> "°C", "kib" -> "KiB".
var DATA_LABEL = {
  b: "B", kb: "KB", mb: "MB", gb: "GB", tb: "TB",
  kib: "KiB", mib: "MiB", gib: "GiB", tib: "TiB"
}

function displayUnit(dim, unit) {
  if (dim === "temperature") return unit === "c" ? "\u00b0C" : (unit === "f" ? "\u00b0F" : "K")
  if (dim === "data") return DATA_LABEL[unit] || unit.toUpperCase()
  return unit.replace(/2$/, "\u00b2").replace(/3$/, "\u00b3")
}

function formatValue(value, unit, dim) {
  return groupThousands(fixedString(value, dim)) + " " + displayUnit(dim, unit)
}

// Ungrouped digits for the clipboard, with dot decimals.
function plain(value, dim) {
  return fixedString(value, dim)
}

// "1 km = 0.62 mi" — makes the row self-explanatory without extra chrome.
function rateLine(result) {
  // Temperature is affine, so "1 °C = 33.8 °F" would read like a delta and is
  // the opposite of helpful. Say what's actually going on instead.
  if (result.dim === "temperature") return "offset, not a ratio"
  var unitRate = 1 * (BASE[result.dim][result.from] / BASE[result.dim][result.to])
  return "1 " + displayUnit(result.dim, result.from) + " = " + groupThousands(fixedString(unitRate, result.dim)) + " " + displayUnit(result.dim, result.to)
}
