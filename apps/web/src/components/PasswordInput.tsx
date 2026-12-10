import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { visibilityLabel?: string }

export default function PasswordInput({ visibilityLabel = 'password', ...props }: Props) {
  const [visible, setVisible] = useState(false)
  const label = `${visible ? 'Hide' : 'Show'} ${visibilityLabel}`
  return <span className="password-input">
    <input {...props} type={visible ? 'text' : 'password'}/>
    <button type="button" className="password-toggle" aria-label={label} aria-pressed={visible} title={label} disabled={props.disabled} onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
    </button>
  </span>
}
