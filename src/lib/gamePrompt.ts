export function buildHowToPlayPrompt(gameName: string): string {
  const name = gameName.trim() || '<game name>';

  return `Write a "How to play" guide for the game named at the bottom.

IMPORTANT:

* Output ONLY the guide.
* Do NOT wrap the answer in code fences.
* Do NOT use HTML.
* Do NOT add explanations before or after the guide.
* Use the markers below exactly as plain text.

MARKUP:

## Heading

### Sub-heading

* Bullet item

1. Numbered step
   **bold text**
   [image:1]

REQUIRED STRUCTURE:

<opening paragraph>

[image:1]

## Overview

## Components

[image:2]

## Setup

1. Step
2. Step

## How to Play

1. Step
2. Step

[image:3]

## How to Win

## Quick Tips

## Photos to add

* Image 1: describe the cover photo
* Image 2: describe the second photo
* Image 3: describe the third photo

RULES:

* Opening paragraph must explain what the game is, player count, and typical play time.
* Every section title must begin with ## or ###.
* Setup and How to Play must use numbered steps.
* Keep instructions concise and easy to read on a public screen.
* Never include links, URLs, tables, citations, or references.
* Never skip the Photos to add section.
* Use 2-3 image placeholders.
* Use the exact placeholder format: [image:number].

Game: ${name}`;
}
