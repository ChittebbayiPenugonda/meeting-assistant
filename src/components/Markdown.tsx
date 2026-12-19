import { createContext, memo, useContext, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Diagram } from './Diagram'

// The text still being streamed, or null once the answer is complete.
const Streaming = createContext<string | null>(null)

function extractText(node: any): string {
  if (node == null) return ''
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(extractText).join('')
  return extractText(node.props?.children)
}

function CodeBlock(props: any) {
  const [copied, setCopied] = useState(false)
  const streaming = useContext(Streaming)
  const { node: _node, ...rest } = props
  const lang = /language-([\w+#-]+)/.exec(props.children?.props?.className ?? '')?.[1] ?? 'code'
  if (lang === 'mermaid') {
    const code = extractText(props.children).trimEnd()
    // Its closing fence has arrived, so the code won't change any more.
    return <Diagram code={code} ready={streaming === null || streaming.includes(`${code}\n\`\`\``)} />
  }
  return (
    <div className="codeblock">
      <div className="code-head">
        <span>{lang}</span>
        <button
          className="copy-code"
          onClick={() => {
            navigator.clipboard.writeText(extractText(props.children)).catch(() => {})
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre {...rest} />
    </div>
  )
}

export const Markdown = memo(function Markdown({ text, live = false }: { text: string; live?: boolean }) {
  return (
    <Streaming.Provider value={live ? text : null}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { ignoreMissing: true }]]} components={{ pre: CodeBlock }}>
      {text}
    </ReactMarkdown>
    </Streaming.Provider>
  )
})
