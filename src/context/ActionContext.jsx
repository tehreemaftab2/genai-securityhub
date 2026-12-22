import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  createRemediationAction,
  getErrorMessage,
  getRemediationActions,
  updateRemediationStatus,
} from '../services/api.js'

/**
 * Backend-persisted simulation state.
 *
 * Every approved, declined, automatic or analyst-review decision is written to
 * the backend audit log through `POST /api/remediation/actions`. Status changes
 * are applied with `PATCH /api/remediation/alerts/{id}/status`, so the backend
 * rule engine is the single source of truth. This provider only keeps an
 * in-memory mirror so the current view updates immediately; nothing is written
 * to sessionStorage or localStorage.
 */

const ActionContext = createContext(null)

const DEFAULT_ACTION_LIMIT = 200

export function ActionProvider({ children }) {
  const [actions, setActions] = useState([])
  const [statusOverrides, setStatusOverrides] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(null)

    getRemediationActions(
      { limit: DEFAULT_ACTION_LIMIT },
      { signal: controller.signal },
    )
      .then((result) => {
        setActions(result.data)
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setError(err)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  /**
   * Records one remediation decision against the backend.
   *
   * For approved containment and automatic resolution the validated status is
   * applied first so a backend rule violation aborts before an audit entry is
   * written. Declines and analyst reviews never change the alert status.
   */
  const recordAction = useCallback(
    async ({
      alertId,
      recommendedAction,
      actionTaken,
      approvalStatus,
      result,
      statusOverride = null,
    }) => {
      if (!alertId) {
        throw new Error('A remediation action requires an alert ID.')
      }

      let appliedAlert = null

      if (statusOverride) {
        appliedAlert = await updateRemediationStatus(alertId, {
          status: statusOverride,
          approval_status: approvalStatus,
        })
      }

      const entry = await createRemediationAction({
        alert_id: alertId,
        recommended_action: recommendedAction,
        action_taken: actionTaken,
        approval_status: approvalStatus,
        execution_result: result,
      })

      setActions((current) => [
        entry,
        ...current.filter((action) => action.id !== entry.id),
      ])

      if (appliedAlert?.status) {
        setStatusOverrides((current) => ({
          ...current,
          [alertId]: appliedAlert.status,
        }))
      }

      setVersion((current) => current + 1)

      return { entry, alert: appliedAlert }
    },
    [],
  )

  /** Resolves the effective alert status, including the in-memory mirror. */
  const getAlertStatus = useCallback(
    (alert) => {
      if (!alert) return ''
      return statusOverrides[alert.id] ?? alert.status
    },
    [statusOverrides],
  )

  /** Newest-first action history for a single alert. */
  const getActionsForAlert = useCallback(
    (alertId) => actions.filter((entry) => entry.alertId === alertId),
    [actions],
  )

  const refreshActions = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  const value = useMemo(
    () => ({
      actions,
      statusOverrides,
      loading,
      error: error ? getErrorMessage(error) : null,
      version,
      recordAction,
      getAlertStatus,
      getActionsForAlert,
      refreshActions,
    }),
    [
      actions,
      statusOverrides,
      loading,
      error,
      version,
      recordAction,
      getAlertStatus,
      getActionsForAlert,
      refreshActions,
    ],
  )

  return (
    <ActionContext.Provider value={value}>{children}</ActionContext.Provider>
  )
}

export function useActionState() {
  const context = useContext(ActionContext)

  if (!context) {
    throw new Error('useActionState must be used inside an ActionProvider')
  }

  return context
}

export default ActionProvider
