import * as React from "react"

import type {
  ToastActionElement,
  ToastProps,
} from "@/components/ui/toast"

const TOAST_LIMIT = 1
const TOAST_REMOVE_DELAY = 1000000

type ToasterToast = ToastProps & {
  id: string
  title?: React.ReactNode
  description?: React.ReactNode
  action?: ToastActionElement
}

const actionTypes = {
  ADD_TOAST: "ADD_TOAST",
  UPDATE_TOAST: "UPDATE_TOAST",
  DISMISS_TOAST: "DISMISS_TOAST",
  REMOVE_TOAST: "REMOVE_TOAST",
} as const

let count = 0

function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER
  return count.toString()
}

type ActionType = typeof actionTypes

type Action =
  | {
      type: ActionType["ADD_TOAST"]
      toast: ToasterToast
    }
  | {
      type: ActionType["UPDATE_TOAST"]
      toast: Partial<ToasterToast>
    }
  | {
      type: ActionType["DISMISS_TOAST"]
      toastId?: ToasterToast["id"]
    }
  | {
      type: ActionType["REMOVE_TOAST"]
      toastId?: ToasterToast["id"]
    }

interface State {
  toasts: ToasterToast[]
}

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

const addToRemoveQueue = (toastId: string) => {
  if (toastTimeouts.has(toastId)) {
    return
  }

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId)
    dispatch({
      type: "REMOVE_TOAST",
      toastId: toastId,
    })
  }, TOAST_REMOVE_DELAY)

  toastTimeouts.set(toastId, timeout)
}

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "ADD_TOAST":
      return {
        ...state,
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT),
      }

    case "UPDATE_TOAST":
      return {
        ...state,
        toasts: state.toasts.map((t) =>
          t.id === action.toast.id ? { ...t, ...action.toast } : t
        ),
      }

    case "DISMISS_TOAST": {
      const { toastId } = action

      // ! Side effects ! - This could be extracted into a dismissToast() action,
      // but I'll keep it here for simplicity
      if (toastId) {
        addToRemoveQueue(toastId)
      } else {
        state.toasts.forEach((toast) => {
          addToRemoveQueue(toast.id)
        })
      }

      return {
        ...state,
        toasts: state.toasts.map((t) =>
          t.id === toastId || toastId === undefined
            ? {
                ...t,
                open: false,
              }
            : t
        ),
      }
    }
    case "REMOVE_TOAST":
      if (action.toastId === undefined) {
        return {
          ...state,
          toasts: [],
        }
      }
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.toastId),
      }
  }
}

const listeners: Array<(state: State) => void> = []

let memoryState: State = { toasts: [] }

function dispatch(action: Action) {
  memoryState = reducer(memoryState, action)
  listeners.forEach((listener) => {
    listener(memoryState)
  })
}

type Toast = Omit<ToasterToast, "id">

function sanitizeToastNode<T>(node: T, isTitle = false): T {
  if (typeof node !== "string") return node

  let text = node.trim()

  // Extract message if string contains a JSON payload like `403: {"error":"..."}`
  if (text.includes("{") && text.includes("}")) {
    const jsonStart = text.indexOf("{")
    try {
      const parsed = JSON.parse(text.slice(jsonStart))
      if (typeof parsed?.message === "string" && parsed.message.trim()) {
        text = parsed.message.trim()
      } else if (typeof parsed?.error === "string" && parsed.error.trim()) {
        text = parsed.error.trim()
      }
    } catch {
      // Ignore JSON parse errors and continue string sanitization
    }
  }

  // Remove HTTP status codes like "400:", "403:", "404 -", "Error 500:", etc.
  text = text
    .replace(/\b(?:status|code|error)?\s*[:#-]?\s*[45]\d{2}\s*[:\-–—]?\s*/gi, " ")
    .replace(/\berrors?\b\s*[:\-–—]?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim()

  if (isTitle && !text) {
    return "Alert" as unknown as T
  }

  return text as unknown as T
}

function toast({ ...props }: Toast) {
  const id = genId()

  const sanitizedTitle =
    props.title !== undefined
      ? sanitizeToastNode(props.title, true)
      : props.variant === "destructive"
        ? "Alert"
        : undefined
  const sanitizedDescription =
    props.description !== undefined
      ? sanitizeToastNode(props.description, false)
      : undefined

  const update = (nextProps: ToasterToast) =>
    dispatch({
      type: "UPDATE_TOAST",
      toast: {
        ...nextProps,
        title:
          nextProps.title !== undefined
            ? sanitizeToastNode(nextProps.title, true)
            : undefined,
        description:
          nextProps.description !== undefined
            ? sanitizeToastNode(nextProps.description, false)
            : undefined,
        id,
      },
    })
  const dismiss = () => dispatch({ type: "DISMISS_TOAST", toastId: id })

  dispatch({
    type: "ADD_TOAST",
    toast: {
      ...props,
      title: sanitizedTitle,
      description: sanitizedDescription,
      duration: props.duration ?? 15000,
      id,
      open: true,
      onOpenChange: (open) => {
        if (!open) dismiss()
      },
    },
  })

  return {
    id: id,
    dismiss,
    update,
  }
}

function useToast() {
  const [state, setState] = React.useState<State>(memoryState)

  React.useEffect(() => {
    listeners.push(setState)
    return () => {
      const index = listeners.indexOf(setState)
      if (index > -1) {
        listeners.splice(index, 1)
      }
    }
  }, [state])

  return {
    ...state,
    toast,
    dismiss: (toastId?: string) => dispatch({ type: "DISMISS_TOAST", toastId }),
  }
}

export { useToast, toast }
