
import { Link } from 'react-router-dom'

function ForgotPassword() {
  return (
    <main className="forgot-page">

      <div className="forgot-container">

        <div className="forgot-heading">

          <span className="section-label">
            Password Recovery
          </span>

          <h1>Forgot Your Password?</h1>

          <p>
            Automated password recovery is currently
            unavailable.
          </p>

        </div>

        <div style={{
          padding: '20px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          margin: '24px 0',
        }}>

          <h3>Password Recovery Information</h3>

          <p style={{
            marginTop: '10px',
            lineHeight: 1.7,
          }}>
            Please contact the HireSense project
            administrator for assistance recovering
            access to your account.
          </p>

          <p style={{
            marginTop: '12px',
            fontSize: '14px',
            color: '#64748b',
          }}>
            Never share your password with anyone.
            No password reset email has been sent.
          </p>

        </div>

        <Link
          to="/login"
          className="forgot-login-btn"
        >
          Back to Login
        </Link>

        <p className="forgot-back-text">

          Don't have an account?{' '}

          <Link to="/register">
            Create Account
          </Link>

        </p>

      </div>

    </main>
  )
}

export default ForgotPassword
