/**
 * @file Crux grammar for tree-sitter
 * @author Floris van Onna
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const integerTypes = [
  "u8",
  "i8",
  "u16",
  "i16",
  "u32",
  "i32",
  "u64",
  "i64",
  "usize",
  "isize",
];

const floatingPointTypes = [
  "f32",
  "f64",
];

const characterTypes = [
  "u8",
  "u16",
  "u32",
];

const escapeSequences = [
  /\\[^ux]/,
  /\\u\{[0-9a-fA-F]+\}/,
  /\\x[0-9a-fA-F]{2}/,
];

export default grammar({
  name: "crux",

  conflicts: $ => [
    [$.tuple_expression, $.tuple_pattern],
    [$.tuple_expression, $.pattern],
    
    [$.binding_pattern, $._simple_name],
  ],

  extras: $ => [
    /\s+/u,
  ],

  precedences: $ => [
    [
      "let",
      "if",
      "else",
      "lambda",
    ]
  ],

  supertypes: $ => [
    $.declaration,
    $.expression,
    $.pattern,
  ],

  word: $ => $.identifier,

  rules: {
    source_file: $ => seq(
      optional(field("namespace", $.top_level_namespace)),
      repeat($.declaration)
    ),
    top_level_namespace: $ => seq(
      "namespace",
      field("name", $._name),
      ";"
    ),

    declaration_list: $ => seq(
      "{",
      repeat($.declaration),
      "}"
    ),
    declaration: $ => choice(
      $.namespace_declaration,
      $.using_declaration,
      $.function_declaration,
    ),

    namespace_declaration: $ => seq(
      "namespace",
      field("name", $._name),
      $.declaration_list
    ),

    using_declaration: $ => seq(
      "using",
      field("name", $._name),
      ";"
    ),

    function_declaration: $ => seq(
      "func",
      field("name", $.identifier),
      field("arguments", $.tuple_pattern),
      $._function_body
    ),
    _function_body: $ => choice(
      field("body", $.block_expression),
      seq($._lambda_body, ";"),
      ";"
    ),

    expression: $ => choice(
      $.block_expression,
      $.tuple_expression,
      $.lambda_expression,
      $.let_expression,
      $.if_expression,
      $.else_expression,
      $._literal_expression,
      $._type_expression,
      $._name
    ),

    block_expression: $ => seq(
      "{",
      repeat($._statement),
      optional(field("value", $.expression)),
      "}"
    ),
    _statement: $ => choice(
      seq($.expression, ";"),
      $.using_declaration
    ),

    tuple_expression: $ => seq(
      "(",
      sepBy($.expression, ","),
      ")"
    ),
    
    lambda_expression: $ => seq(
      field("arguments", $.tuple_pattern),
      $._lambda_body
    ),
    _lambda_body: $ => prec("lambda", seq(
      "->",
      field("body", $.expression)
    )),

    let_expression: $ => prec("let", seq(
      "let",
      field("pattern", $.pattern),
      "=",
      field("value", $.expression)
    )),

    if_expression: $ => prec("if", seq(
      "if",
      field("condition", $.expression),
      "then",
      field("value", $.expression)
    )),

    else_expression: $ => prec.left("else", seq(
      field("optional", $.expression),
      "else",
      field("value", $.expression)
    )),

    _literal_expression: $ => choice(
      $.boolean_literal,
      $.integer_literal,
      $.floating_point_literal,
      $.character_literal,
      $.string_literal,
    ),

    boolean_literal: $ => token(choice(
      "true",
      "false"
    )),

    integer_literal: $ => token(seq(
      choice(
        /[0-9][0-9_]*/,
        /0x[0-9a-fA-F_]+/,
        /0b[01_]+/,
        /0o[0-7_]+/,
      ),
      optional(choice(...integerTypes))
    )),

    floating_point_literal: $ => token(seq(
      optional(/[0-9][0-9_]*/),
      ".",
      /[0-9_]+/,
      optional(/[eE][+-]?[0-9_]+/),
      optional(choice(...floatingPointTypes))
    )),

    character_literal: $ => token(seq(
      "\'",
      choice(
        /[^'\\]/,
        ...escapeSequences
      ),
      "\'",
      optional(choice(...characterTypes))
    )),

    string_literal: $ => token(seq(
      "\"",
      repeat(choice(
        /[^\n"\\]+/,
        ...escapeSequences
      )),
      "\"",
      optional(choice(...characterTypes))
    )),

    _type_expression: $ => choice(
      $.primitive_type,
    ),

    primitive_type: $ => choice(
      "type",
      "bool",
      ...integerTypes,
      ...floatingPointTypes
    ),

    pattern: $ => choice(
      prec.dynamic(-1, $.expression),
      $.tuple_pattern,
      $.binding_pattern,
    ),

    tuple_pattern: $ => seq(
      "(",
      sepBy($.pattern, ","),
      ")"
    ),

    binding_pattern: $ => seq(
      field("mutability", optional($.mutability_specifier)),
      field("bind_as", optional($.binding_specifier)),
      field("type", optional($.expression)),
      field("name", $.identifier)
    ),
    mutability_specifier: $ => token("mut"),
    binding_specifier: $ => token(choice(
      "in",
      "out",
      "ref"
    )),

    _name: $ => choice(
      $.qualified_name,
      $._simple_name,
    ),
    qualified_name: $ => seq(
      field("qualifier", $._name),
      "::",
      field("name", $._simple_name)
    ),
    _simple_name: $ => choice(
      $.identifier,
    ),

    identifier: $ => /[_\p{XID_Start}][_\p{XID_Continue}]*/u,
  }
});

/**
 * Creates a rule to match one or more occurrences of the rule separated by the separator.
 *
 * @param {RuleOrLiteral} rule - The rule to match one or more times.
 * @param {RuleOrLiteral} sep - The separator to interleave between occurrences of the rule.
 *
 * @returns {SeqRule}
 */
function sepBy1(rule, sep) {
  return seq(rule, repeat(seq(sep, rule)));
}

/**
 * Creates a rule to match zero or more occurrences of the rule separated by the separator.
 *
 * @param {RuleOrLiteral} rule - The rule to match zero or more times.
 * @param {RuleOrLiteral} sep - The separator to interleave between occurrences of the rule.
 *
 * @returns {ChoiceRule}
 */
function sepBy(rule, sep) {
  return optional(sepBy1(rule, sep));
}
