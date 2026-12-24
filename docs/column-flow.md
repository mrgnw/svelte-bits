# ColumnFlow

A long list as fixed-height rows that fill column 1, then column 2, and so on. Scrolling by one item moves every row up one cell, and the top row of each column goes to the bottom of the previous column. Only the visible rows are in the DOM.

```svelte
<script lang="ts">
	import { ColumnFlow } from '@mrgnw/svelte-bits/column-flow';

	const people = Array.from({ length: 120 }, (_, n) => ({ id: n, name: `Person ${n + 1}` }));
</script>

<div style="height: 100dvh">
	<ColumnFlow items={people} label="People" motion="wrap">
		{#snippet item(person)}
			<a href="/people/{person.id}">{person.name}</a>
		{/snippet}
	</ColumnFlow>
</div>
```

The parent must have a definite height.

## Props

| Prop | Type | Default | Purpose |
|-|-|-|-|
| `items` | `readonly T[]`, `T extends { id: string \| number }` | required | Rows in order. Ids are unique. |
| `item` | `Snippet<[T, number]>` | required | Content of one row: the item and its index. The component owns the `<li>`. |
| `label` | `string` | required | Accessible name of the group and the list. |
| `motion` | `'move' \| 'wrap' \| 'shrink' \| 'fade'` | `'shrink'` | How a row gets from one column to the previous one. Can change at any time. |
| `labels` | `{ previous: string; next: string }` | `'Previous items'`, `'Next items'` | Names of the two page buttons. |
| other attributes | `HTMLAttributes<HTMLDivElement>` | | Spread on the root. `class` merges. The component's own attributes replace yours. `onkeydown`, `onwheel` and `onpointerdown`, `move`, `up` and `cancel` are not accepted. |

`COLUMN_FLOW_MOTIONS` lists the four motions, for pickers.

| Motion | A row that changes column |
|-|-|
| `move` | Slides straight from one cell to the other. |
| `wrap` | Curves over the top of its column and under the bottom of the previous one, at full size and opacity. |
| `shrink` | Shrinks away at the old cell and settles in at the new one. |
| `fade` | Rises out of the old cell and fades in at the new one. |

## Sizes

| Property | Default | Purpose |
|-|-|-|
| `--column-flow-row` | `56px` | Least row height. Rows stretch to fill the height. |
| `--column-flow-column` | `260px` | Least column width. Columns stretch to fill the width. |
| `--column-flow-gutter` | `24px` | Space around the list and between columns. A length, not a percentage. |
| `--column-flow-paper` | `Canvas` | Background behind a row while it wraps, so crossing text stays readable. |

The sizes are read when the list is measured. You can change them in a media query. A change that does not resize the list, such as toggling a class, applies at the next resize.

## Input

| Input | Behavior |
|-|-|
| Wheel | Vertical only. 60px moves one item, at most 3 per event. At the first or last item the wheel scrolls the page. |
| Arrow up and down | One item. |
| Page up and down, page buttons | One screen of items. |
| Home, End | First item, last item. |
| Touch and pen | A vertical drag moves 48px per item and flings. A horizontal drag is ignored. |

A vertical swipe on the list never scrolls the page, even at the first or last item. A list that fills the screen traps touch users, so leave page space beside it to swipe on.

Shift+Arrow is left to the browser. Other keys work while focus is inside the list, except in `input`, `textarea`, `select` and `contenteditable`.

A row with its own horizontal scroller needs this on that scroller, or a vertical drag starting on it scrolls the page:

```css
touch-action: pan-x pinch-zoom;
```

Scrolling stops when the last item reaches the top-left cell.

## Accessibility

- The list is a `ul` with `aria-setsize` and `aria-posinset`, so the total is announced.
- Rows outside the screen are `inert`.
- If the focused row leaves the screen, focus moves to the list.
- Two page buttons are visually hidden until focused. Screen reader swipes send no wheel, drag or key events, so these are how a screen reader reaches later items.
- With reduced motion, the list jumps in whole steps with no animation.
- Not tested with a screen reader.

## Limits

- A row is mounted when it enters the screen and destroyed when it leaves. Keep state that must survive in your data.
- The server renders the first 120 items. Later items need JavaScript.
- `shrink` and `fade` show a row twice by cloning its DOM. `id` and `name` are removed from the clone. Canvas, video and iframe content is not copied faithfully. Clones live in a second list, so selectors tied to the first list do not reach them.
- The scroll position cannot be read or set. Inserting items above the current position shifts what is shown.
- The position is an index and stays when `items` changes, so filtering while scrolled can hide most results. Key the list on the filter to start at the top again:

  ```svelte
  {#key query}
  	<ColumnFlow items={matches} label="People">
  		{#snippet item(person)}
  			{person.name}
  		{/snippet}
  	</ColumnFlow>
  {/key}
  ```
- One row height, columns filled top to bottom, left-to-right layout only.
