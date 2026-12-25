<%*
const rawTitle = tp.file.title;
const isUntitled = !rawTitle || rawTitle === "Untitled";

const cleanTitle = !isUntitled
  ? rawTitle
      .replace(/-and-/gi, " & ")
      .replace(/-/g, " ")
      .replace(/\b(ai|ml|dsa|os|cse|ui|ux|api|pdf|html|css|js|ts)\b/gi, m => m.toUpperCase())
      .replace(/\b[a-z]/g, c => c.toUpperCase())
  : "";

const title = cleanTitle || (await tp.system.prompt("Title")) || "Untitled";
const tagsInput = (await tp.system.prompt("Tags (comma separated, e.g. essay, thinking)")) || "";
const tags = tagsInput
  .split(",")
  .map((t) => t.trim().replace(/^#/, ""))
  .filter(Boolean);
const tagLine = tags.length ? `[${tags.join(", ")}]` : "[]";
const today = tp.date.now("YYYY-MM-DD");
-%>
---
title: "<% title %>"
author: Ridoy
visibility: public
date: <% today %>
tags: <% tagLine %>
updatedAt: <% today %>
---

<% tp.file.cursor() %>
