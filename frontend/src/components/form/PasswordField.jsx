import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import IconButton from '../ui/IconButton.jsx'
import TextField from '../ui/TextField.jsx'

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false)

  return (
    <TextField
      type={visible ? 'text' : 'password'}
      trailing={
        <IconButton
          icon={visible ? EyeOff : Eye}
          label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((shown) => !shown)}
          className="text-ink-muted hover:text-ink"
        />
      }
      {...props}
    />
  )
}
