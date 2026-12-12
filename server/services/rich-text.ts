import { isTag, isText, type ChildNode } from 'domhandler'
import { parseDocument } from 'htmlparser2'
import sanitizeHtml from 'sanitize-html'
import type { RichNode, RichTag } from '../../shared/types/rich-text'

const tags = [
  'p',
  'br',
  'strong',
  'em',
  's',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
] as const
const allowed = new Set<string>(tags)
export function sanitizeRichText(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [...tags],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  })
}
function isRichTag(name: string): name is RichTag {
  return allowed.has(name)
}
function convert(nodes: ChildNode[]): RichNode[] {
  return nodes.flatMap((node): RichNode[] => {
    if (isText(node)) return [{ type: 'text', text: node.data }]
    if (isTag(node) && isRichTag(node.name))
      return [
        { type: 'element', tag: node.name, children: convert(node.children) },
      ]
    return []
  })
}
export function richTextNodes(input: string): RichNode[] {
  return convert(parseDocument(sanitizeRichText(input)).children)
}
