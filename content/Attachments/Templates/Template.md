<%*
const rawTitle = tp.file.title;
const isUntitled = !rawTitle || /^untitled(\s+\d+)?$/i.test(rawTitle);

const cleanTitle = !isUntitled
  ? rawTitle
      .replace(/-and-/gi, " & ")
      .replace(/[-_]+/g, " ")
      .replace(/\b(ai|ml|dsa|os|cse|ui|ux|api|pdf|html|css|js|ts)\b/gi, (m) => m.toUpperCase())
      .replace(/\b[a-z]/g, (c) => c.toUpperCase())
      .trim()
  : "";

const inputTitle = (await tp.system.prompt("Title", cleanTitle)) || cleanTitle || "Untitled";
const title = inputTitle.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const visibility = (await tp.system.suggester(["public", "private"], ["public", "private"], false, "Visibility")) || "public";
const type = (await tp.system.suggester(["note", "post"], ["note", "post"], false, "Type")) || "note";
const tagsInput = (await tp.system.prompt("Tags (comma separated, e.g. essay, travel, python)")) || "";
const tags = [...new Set(
  tagsInput
    .split(",")
    .map((t) => t.trim().replace(/^#/, "").toLowerCase())
    .filter(Boolean)
)];
const tagLine = tags.length ? `[${tags.join(", ")}]` : "[]";
const today = tp.date.now("YYYY-MM-DD");
-%>
---
title: "<% title %>"
author: Ridoy
visibility: <% visibility %>
type: <% type %>
date: <% today %>
tags: <% tagLine %>
---

<% tp.file.cursor() %>
