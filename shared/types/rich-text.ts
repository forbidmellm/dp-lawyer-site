export type RichTag =
  | 'p'
  | 'br'
  | 'strong'
  | 'em'
  | 's'
  | 'h2'
  | 'h3'
  | 'ul'
  | 'ol'
  | 'li'
  | 'blockquote'
export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'element'; tag: RichTag; children: RichNode[] }
