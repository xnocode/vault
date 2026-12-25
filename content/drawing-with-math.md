---
title: "Drawing With Pure Math"
visibility: public
type: post
author: Ridoy
date: 2025-12-18
tags: [essay, generative, art, python]
description: "Six tiny rules, a black canvas, and how simple arithmetic turns into spirals, waves, and interference patterns."
---

You do not need a brush or a tablet to sketch something worth looking at. Give a blank black canvas a single rule, repeat it a few hundred times with a thin bright line, and structure appears almost by accident.

Each image below comes from a short loop where one tiny tweak to a constant completely shifts the mood of the drawing.

## The spiral in nine lines

The phyllotaxis plot is probably the simplest place to start. A radius grows with the square root of the step index while each new dot rotates by the golden angle (`137.508°`):

```python
import math

for i in range(900):
    r = 10 * math.sqrt(i) * 1.43          # distance expands as sqrt(i)
    t = math.radians(137.508) * i          # turn by the golden angle
    x = 700 + r * math.cos(t)
    y = 466 + r * math.sin(t)
    dot(x, y, size=6.2 - 5.6 * i / 900, pink=(i % 89 == 0))
```

Coloring every 89th point pink reveals the hidden geometry: because `89` is a Fibonacci number, those dots naturally trace out a single spiral arm across the entire disc.

## Two experiments side by side

![Phyllotaxis: every point rotated 137.5° from the last as the radius grows by a square root, with every 89th dot highlighted in pink.](phyllotaxis.jpg)
![A harmonograph: two damped pendulums, slightly detuned against each other, sketching until their motion fades out.](harmonograph.jpg)

## The full gallery

![Moire interference: two overlapping sets of thin concentric circles spaced 13px apart, offset slightly from center.](moire.png)
![A wave field: 28 layered ridges drawn back to front, each line masking the one behind it.](wavefield.jpg)
![A flow field: 1,400 particles drifting along a shared invisible vector field until they leave the frame.](flowfield.jpg)
![A rosette: a pen mounted on a small wheel rolling inside a fixed ring, closing into 9 lobes after 11 turns.](rosette.jpg)

That is the real joy of generative sketches — change one number, wait half a second, and the same ten lines of code invent an entirely different picture.
