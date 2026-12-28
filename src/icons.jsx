const Icon = ({ children, ...props }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {children}
  </svg>
)

export const RotateIcon = (props) => (
  <Icon {...props}>
    <path d="M20 12a8 8 0 1 1-2.5-5.8" />
    <path d="M18 2.5v4h-4" />
  </Icon>
)

export const ResetIcon = () => (
  <Icon>
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9M20 15v3.500a1.500 1.500 0 0 1-1.500 1.500H15M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15" />
    <circle cx="12" cy="12" r="1.5" />
  </Icon>
)

export const CheckIcon = () => (
  <Icon className="check">
    <path d="M5 12.5 10 17l9-10" pathLength="1" />
  </Icon>
)

export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)
