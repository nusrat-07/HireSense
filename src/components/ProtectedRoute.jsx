
import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'

const VALID_ROLES = [
  'candidate',
  'recruiter',
]

/* =================================
   GET CURRENT USER SESSION
================================= */

function getCurrentUser() {
  try {
    const savedUser =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    if (!savedUser) return null

    const user = JSON.parse(savedUser)

    if (
      !user ||
      typeof user !== 'object' ||
      !user.id ||
      typeof user.email !== 'string' ||
      !user.email.trim() ||
      !VALID_ROLES.includes(user.accountType)
    ) {
      return null
    }

    return user
  } catch {
    return null
  }
}

/* =================================
   PROTECTED ROUTE
================================= */

function ProtectedRoute({
  children,
  allowedRole,
}) {
  const location = useLocation()

  const [currentUser, setCurrentUser] =
    useState(getCurrentUser)

  /* =================================
     SESSION CHANGE LISTENER
  ================================= */

  useEffect(() => {
    const updateSession = () => {
      setCurrentUser(getCurrentUser())
    }

    window.addEventListener(
      'hireai-auth-change',
      updateSession
    )

    window.addEventListener(
      'storage',
      updateSession
    )

    window.addEventListener(
      'focus',
      updateSession
    )

    updateSession()

    return () => {
      window.removeEventListener(
        'hireai-auth-change',
        updateSession
      )

      window.removeEventListener(
        'storage',
        updateSession
      )

      window.removeEventListener(
        'focus',
        updateSession
      )
    }
  }, [])

  /* =================================
     LOGIN REQUIRED
  ================================= */

  if (!currentUser) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from:
            location.pathname +
            location.search +
            location.hash,
        }}
      />
    )
  }

  /* =================================
     ROLE VALIDATION
  ================================= */

  const allowedRoles = Array.isArray(allowedRole)
    ? allowedRole
    : allowedRole
      ? [allowedRole]
      : VALID_ROLES

  /* =================================
     ROLE-BASED DASHBOARD
  ================================= */

  const dashboardByRole = {
    candidate: '/candidate-dashboard',
    recruiter: '/recruiter-dashboard',
  }

  /* =================================
     UNAUTHORIZED PAGE ACCESS
  ================================= */

  if (
    !allowedRoles.includes(
      currentUser.accountType
    )
  ) {
    const dashboardPath =
      dashboardByRole[currentUser.accountType] ||
      '/'

    return (
      <Navigate
        to={dashboardPath}
        replace
        state={{
          accessDenied: true,
          message:
            'You do not have permission to access this page.',
        }}
      />
    )
  }

  /* =================================
     AUTHORIZED ACCESS
  ================================= */

  return children
}

export default ProtectedRoute
