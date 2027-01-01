---
title: Python
author: Ridoy
visibility: private
type: note
date: 2026-08-01
tags:
  - python
---

Now we are going to write our first Python program. With it, we can print something on the screen.

## First Program

```python
print("Hello World")
```

Just click the **Run** button to see the output. Using `print()`, we can easily display anything on the screen. Whatever we write inside double quotes (`"..."`) or single quotes (`'...'`) gets printed.

```mermaid
flowchart LR
    A["Input: 'Hello World'"] --> B["print()"]
    B --> C["Output: Hello World"]
```

## Printing Multiple Values

If you want to print multiple strings on the same line, separate them with a comma:

```python
print("Hello World", "with Python")
```

```text
Hello World with Python
```

Because `print()` adds a space between comma-separated values automatically, you do not need to add an extra space yourself.

If you want them on different lines, write two separate `print()` statements:

```python
print("Hello World")
print("With Python")
```

```text
Hello World
With Python
```

### Newline (`\n`)

There is another way to print on a new line inside a single `print()` call: use `\n` (backslash `n`).

```python
print("Hello World\nwith Python")
```

```text
Hello World
with Python
```

> Use a single backslash (`\n`), not `\\n`. Writing `\\n` prints the literal characters `\n` instead of breaking the line.

## Character Set

Python programs are written using a **character set**, which defines the valid characters Python recognizes:

- **Letters:** A–Z, a–z
- **Digits:** 0–9
- **Punctuation & Quotes:** `.` `,` `;` `:` `!` `?` `'` `"`
- **Operators:** `+` `-` `*` `/` `=` `<` `>` `%`
- **Brackets:** `()` `[]` `{}`
- **Whitespace:** space, tab (`\t`), newline (`\n`)
- **Other:** all **ASCII** & **Unicode** characters in data and literals

## Variables

Variables are like containers. We can give them a name and store values inside them.

```python
name = "xnocode"
age = 25
pi = 3.1416

print(name, age, pi)
print("My age is:", age)
print("Your age is:", age - 5)
```

```text
xnocode 25 3.1416
My age is: 25
Your age is: 20
```

Here is how those variables look in memory:

```mermaid
flowchart LR
    V1["name"] --> D1["'xnocode'"]
    V2["age"] --> D2["25"]
    V3["pi"] --> D3["3.1416"]
```

You can also change a variable's value later:

```python
score = 10
score = 20
print("Score:", score)
```

```text
Score: 20
```

### Naming Rules

- Start with a **letter** (`a–z`, `A–Z`) or an **underscore** (`_`).
- Use only letters, digits (`0–9`), and underscores (`_`) — no spaces or hyphens (`-`).
- Do not start with a digit (`2name` is invalid).
- Do not use Python keywords (`if`, `for`, `class`, `True`).

```python
_name = "xnocode"
print("My name is:", _name)
```

```text
My name is: xnocode
```

```mermaid
flowchart TD
    Start["Variable name"] --> Q1{"Starts with letter or '_'?"}
    Q1 -->|No| Bad["Invalid (SyntaxError)"]
    Q1 -->|Yes| Q2{"Only letters, digits, '_'?"}
    Q2 -->|No| Bad
    Q2 -->|Yes| Q3{"Python keyword?"}
    Q3 -->|Yes| Bad
    Q3 -->|No| Good["Valid name"]
```

## Indentation

In Python, indentation (the spaces at the start of a line) is very important. Instead of curly braces `{}`, Python uses **4 spaces** to group lines inside a block.

```python
age = 20

if age >= 18:
    print("You are an adult.")
    print("Inside the if block.")

print("Outside the if block.")
```

```text
You are an adult.
Inside the if block.
Outside the if block.
```

If you skip indentation inside a block, Python stops with an `IndentationError`:

```python
if age >= 18:
print("IndentationError!")
```

## Case Sensitivity

Python is **case-sensitive**, so `name`, `Name`, and `NAME` are three completely different variables.

```python
name = "xnocode"
Name = "Ridoy"
NAME = "Python"

print(name, Name, NAME)
```

```text
xnocode Ridoy Python
```

The same rule applies to built-in functions: `print()` works, while `Print()` or `PRINT()` raises a `NameError`.
