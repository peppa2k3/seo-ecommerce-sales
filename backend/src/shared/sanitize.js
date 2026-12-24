import sanitizeHtml from 'sanitize-html';
/** Admin-authored rich text is sanitised ON WRITE; the storefront may render it as trusted HTML. */
export const cleanHtml = (html) => sanitizeHtml(html ?? '', {
  allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'a', 'img', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'hr', 'code', 'pre'],
  allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'], allowProtocolRelative: false,
  transformTags: { a: (tag, attrs) => ({ tagName: 'a', attribs: { ...attrs, ...(attrs.target === '_blank' ? { rel: 'noopener noreferrer' } : {}) } }), img: (tag, attrs) => ({ tagName: 'img', attribs: { ...attrs, loading: 'lazy' } }) },
});
