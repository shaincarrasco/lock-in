import { useState } from 'react'
import { getKey, setKey } from '../../lib/foodphoto.ts'
import { Button, Field } from '../../ui/kit.tsx'

export function KeyForm({ onSaved }: { onSaved: () => void }) {
  const [value, setValue] = useState('')
  const has = !!getKey()
  const looksRight = value.trim().startsWith('sk-ant-')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (looksRight) {
          setKey(value)
          setValue('')
          onSaved()
        }
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-sub text-ink-2">
        Make one in the{' '}
        <a
          className="font-semibold text-rope-ink underline underline-offset-2"
          href="https://platform.claude.com/settings/keys"
          target="_blank"
          rel="noreferrer"
        >
          Claude Console
        </a>{' '}
        and give it a low spend limit. Each photo costs a few cents. The key stays on this phone and only goes to Anthropic. Your photos go
        there too.
      </p>
      <Field
        label={has ? 'Replace your key' : 'Claude API key'}
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder="sk-ant-"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        {...(value && !looksRight && { hint: 'Keys start with sk-ant-' })}
      />
      <Button type="submit" look="soft" disabled={!looksRight}>
        Save key on this phone
      </Button>
      {has && (
        <Button
          look="danger"
          onClick={() => {
            setKey('')
            onSaved()
          }}
        >
          Remove key
        </Button>
      )}
    </form>
  )
}
