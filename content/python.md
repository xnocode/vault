---
title: Python
author: Ridoy
visibility: public
type: note
date: 2026-08-01
tags:
  - python
---

Now we are going to write our first Python program. With this program, we can display text on the screen.

## First Program

```python
print("Hello World")
```

You can run this program by clicking the **Run** button to see the output. Using the `print()` function, we can easily display text, numbers, or other values on the screen.

```mermaid
flowchart LR
    A["Input: String ('Hello World')"] --> B["Python: print() function"]
    B --> C["Output: Hello World"]
```

Whatever we write inside quotation marks (either double `"..."` or single `'...'`) is printed as text.

## Printing Multiple Values

### On the Same Line

If you want to print multiple strings on the same line, separate them with a comma:

```python
print("Hello World", "with Python")
```

After running this, both strings appear on the same line, separated by a single space:

```text
Hello World with Python
```

### On Different Lines

By default, every `print()` statement moves to a new line when it finishes. To print statements on separate lines, write two `print()` calls:

```python
print("Hello World")
print("With Python")
```

When you run this, each line is displayed separately:

```text
Hello World
With Python
```

### Using the Newline Character (`\n`)

There is another way to break output into multiple lines inside a single `print()` call: use the newline escape sequence `\n` (backslash `n`).

```python
print("Hello World\nwith Python")
```

Both phrases now appear on separate lines:

```text
Hello World
with Python
```

> **Note:** Use a single backslash (`\n`), not a double backslash (`\\n`). Writing `\\n` tells Python to print the literal characters `\n` instead of starting a new line.

### How `print()` Formats Output

```mermaid
flowchart TD
    Start["print() call"] --> Choice{"How do you separate text?"}
    Choice -->|Comma| SameLine["Same line with a space"]
    Choice -->|Separate calls| TwoLines["Two separate lines (default end)"]
    Choice -->|Escape sequence| Escaped["Line break inside one string"]
```

## Character Set

Python programs are written using a **character set**, which defines the valid characters recognized by the Python interpreter.

- **Letters:** A–Z, a–z
- **Digits:** 0–9
- **Punctuation & Quotes:** `.` `,` `;` `:` `!` `?` `'` `"`
- **Operators:** `+` `-` `*` `/` `=` `<` `>` `%`
- **Brackets:** `()` `[]` `{}`
- **Whitespace:** space, tab (`\t`), newline (`\n`)
- **Other:** all **ASCII** & **Unicode** characters as part of data and literals

## Variables

Think of a variable like a container. We can give it a name and store a value inside it, then reuse that value anywhere in our program.

```python
name = "xnocode"
age = 25
pi = 3.1416

print(name, age, pi)
print("My age is:", age)
print("Your age is:", age - 5)
```

When you run this, Python prints the stored values and even calculates `age - 5` on the spot:

```text
xnocode 25 3.1416
My age is: 25
Your age is: 20
```

> **Tip:** Notice we wrote `"My age is:"` without an extra trailing space. Because `print()` automatically adds a single space between comma-separated items, adding your own space would print two spaces.

Here is how Python stores those variables in memory:

```mermaid
flowchart LR
    V1["name"] --> D1["'xnocode' (string)"]
    V2["age"] --> D2["25 (integer)"]
    V3["pi"] --> D3["3.1416 (float)"]
```

### Changing a Variable's Value

Because a variable is just a container, you can replace the value inside it later in your code:

```python
score = 10
print("First score:", score)

score = 20
print("Updated score:", score)
```

Output:

```text
First score: 10
Updated score: 20
```

### Variable Naming Rules

When choosing a name for a variable, Python follows a few simple rules:

- It must start with a **letter** (`a–z`, `A–Z`) or an **underscore** (`_`).
- It can contain **letters**, **digits** (`0–9`), and **underscores** (`_`), but no spaces or hyphens (`-`).
- It cannot start with a **digit** (for example, `2name` is invalid).
- It cannot be a reserved Python **keyword** (such as `if`, `for`, `class`, or `True`).

Here is an example using a leading underscore:

```python
_name = "xnocode"
print("My name is:", _name)
```

Output:

```text
My name is: xnocode
```

Valid vs invalid examples:

```python
# Valid names
user_name = "xnocode"
_score = 100
age2 = 25

# Invalid names (these will cause a SyntaxError)
# 2age = 25
# user-name = "xnocode"
# my age = 25
```

```mermaid
flowchart TD
    Start["Choose a variable name"] --> Q1{"Starts with letter or '_'?"}
    Q1 -->|No| Bad1["Invalid name (SyntaxError)"]
    Q1 -->|Yes| Q2{"Only letters, digits, or '_'?"}
    Q2 -->|No| Bad2["Invalid name (no spaces or '-')"]
    Q2 -->|Yes| Q3{"Is it a Python keyword?"}
    Q3 -->|Yes| Bad3["Invalid name (reserved word)"]
    Q3 -->|No| Good["Valid variable name"]
```

## Indentation in Python

In Python, **indentation** (the spaces at the beginning of a line) is very important. Unlike many other languages that use curly braces `{}` to group code together, Python uses indentation to know which lines belong inside a block.

The standard convention is **4 spaces** per indentation level.

```python
age = 20

if age >= 18:
    print("You are an adult.")
    print("Both lines belong inside the if block.")

print("This line runs regardless of age.")
```

Output:

```text
You are an adult.
Both lines belong inside the if block.
This line runs regardless of age.
```

If you forget to indent the code inside a block, Python stops with an `IndentationError`:

```python
age = 20

if age >= 18:
print("This will cause an IndentationError!")
```

```mermaid
flowchart TD
    Header["if age >= 18:"] --> Check{"Indented by 4 spaces?"}
    Check -->|Yes| Block["Belongs inside the if block"]
    Check -->|No| Err["IndentationError (or outside block)"]
```

## Case Sensitivity

Python is **case-sensitive**, which means uppercase and lowercase letters are treated as completely different characters. So `name`, `Name`, and `NAME` are three separate variables, even though they look similar to us.

```python
name = "xnocode"
Name = "Ridoy"
NAME = "Python"

print(name)
print(Name)
print(NAME)
```

Output:

```text
xnocode
Ridoy
Python
```

```mermaid
flowchart LR
    A["name"] --> VA["'xnocode'"]
    B["Name"] --> VB["'Ridoy'"]
    C["NAME"] --> VC["'Python'"]
```

The same rule applies to built-in functions and keywords. For example, `print("Hi")` works, while `Print("Hi")` or `PRINT("Hi")` raises a `NameError`.



