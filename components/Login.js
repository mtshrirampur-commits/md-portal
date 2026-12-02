function Login({ onLogin, onClose, instituteName }) {
    const [username, setUsername] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [showPassword, setShowPassword] = React.useState(false);
    const [error, setError] = React.useState('');
    const [infoMsg, setInfoMsg] = React.useState('');
    const [demoOtpPreview, setDemoOtpPreview] = React.useState('');
    const [isSubmitting, setIsSubmitting] = React.useState(false);

    const [loginMode, setLoginMode] = React.useState('password'); // 'password' | 'otp'
    const [otpStep, setOtpStep] = React.useState(1); // 1: Enter Username, 2: Enter OTP
    const [enteredOtp, setEnteredOtp] = React.useState('');
    const [resendCooldown, setResendCooldown] = React.useState(0);

    React.useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    React.useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown(prev => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setInfoMsg('');
        setIsSubmitting(true);
        try {
            const user = await api.login(username.trim(), password);
            onLogin(user);
        } catch (err) {
            setError(err.message || 'Invalid username or password. Please verify your credentials.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleQuickFill = (u, p) => {
        setUsername(u);
        setPassword(p);
        setError('');
        setInfoMsg('');
        setDemoOtpPreview('');
        setLoginMode('password');
    };

    const handleSendOtp = async (e) => {
        if (e) e.preventDefault();
        setError('');
        setInfoMsg('');
        setIsSubmitting(true);
        try {
            const res = await api.sendOtp(username.trim());
            setOtpStep(2);
            setResendCooldown(30);
            setInfoMsg(res.message || 'OTP generated. Valid for 5 minutes.');
            if (res.demoOtp) {
                setDemoOtpPreview(res.demoOtp);
            } else {
                setDemoOtpPreview('');
            }
        } catch (err) {
            setError(err.message || 'Failed to generate OTP. Please verify your username.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            const user = await api.verifyOtp(username.trim(), enteredOtp.trim());
            onLogin(user);
        } catch (err) {
            setError(err.message || 'Invalid or expired OTP. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-content animate-fade-in" style={{ padding: '40px' }}>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close login modal"
                    style={{
                        position: 'absolute',
                        top: '24px',
                        right: '24px',
                        background: 'rgba(255, 255, 255, 0.1)',
                        border: 'none',
                        color: 'var(--text-muted)',
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.2rem',
                        transition: 'all 0.2s ease'
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.color = 'white'; e.currentTarget.style.background = 'rgba(255,255,255,0.2)'; }}
                    onMouseOut={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
                >
                    <i className="fas fa-times"></i>
                </button>

                <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '20px',
                        background: 'var(--primary-gradient)',
                        margin: '0 auto 16px auto',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '2rem',
                        color: 'white',
                        boxShadow: 'var(--glow-primary)'
                    }}>
                        <i className="fas fa-user-shield"></i>
                    </div>
                    <h2 style={{ fontSize: '1.8rem', color: 'white', marginBottom: '8px' }}>
                        Welcome to <span className="text-gradient">{instituteName || 'M&DTEST.com'}</span>
                    </h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '16px' }}>
                        {loginMode === 'password'
                            ? 'Enter your username and password to access your exam portal.'
                            : 'Log in securely using a server-verified One-Time Password.'}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                        <button
                            type="button"
                            onClick={() => { setLoginMode('password'); setError(''); setInfoMsg(''); setDemoOtpPreview(''); }}
                            className={loginMode === 'password' ? 'btn-primary' : 'btn-secondary'}
                            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '8px' }}
                        >
                            Password Login
                        </button>
                        <button
                            type="button"
                            onClick={() => { setLoginMode('otp'); setError(''); setInfoMsg(''); setDemoOtpPreview(''); setOtpStep(1); setEnteredOtp(''); }}
                            className={loginMode === 'otp' ? 'btn-primary' : 'btn-secondary'}
                            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '8px' }}
                        >
                            OTP Login
                        </button>
                    </div>
                </div>

                {error && (
                    <div style={{
                        background: 'var(--danger-bg)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        padding: '12px 16px',
                        borderRadius: '12px',
                        color: 'var(--danger-color)',
                        marginBottom: '20px',
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                    }}>
                        <i className="fas fa-exclamation-circle" style={{ fontSize: '1.2rem' }}></i>
                        <span>{error}</span>
                    </div>
                )}

                {infoMsg && (
                    <div style={{
                        background: 'var(--success-bg)',
                        border: '1px solid rgba(16, 185, 129, 0.4)',
                        padding: '12px 16px',
                        borderRadius: '12px',
                        color: 'var(--success-color)',
                        marginBottom: '20px',
                        fontSize: '0.88rem'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <i className="fas fa-check-circle" style={{ fontSize: '1.1rem' }}></i>
                            <span>{infoMsg}</span>
                        </div>
                        {demoOtpPreview && (
                            <div style={{
                                marginTop: '10px',
                                padding: '8px 12px',
                                background: 'rgba(0,0,0,0.35)',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                color: '#e2e8f0'
                            }}>
                                <span>Demo OTP: <strong style={{ color: '#fbbf24', letterSpacing: '0.15em', fontFamily: 'monospace', fontSize: '1rem' }}>{demoOtpPreview}</strong></span>
                                <button
                                    type="button"
                                    onClick={() => setEnteredOtp(demoOtpPreview)}
                                    style={{
                                        background: 'rgba(251, 191, 36, 0.2)',
                                        border: '1px solid rgba(251, 191, 36, 0.4)',
                                        color: '#fbbf24',
                                        padding: '4px 10px',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontSize: '0.78rem',
                                        fontWeight: '600'
                                    }}
                                >
                                    Auto-Fill
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {loginMode === 'password' ? (
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div>
                            <label className="input-label" htmlFor="username">
                                <i className="fas fa-user" style={{ marginRight: '8px' }}></i> Username
                            </label>
                            <input
                                id="username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="input-premium"
                                placeholder="Enter username (e.g. admin / student)"
                                autoComplete="username"
                                required
                            />
                        </div>

                        <div>
                            <label className="input-label" htmlFor="password">
                                <i className="fas fa-lock" style={{ marginRight: '8px' }}></i> Password
                            </label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input-premium"
                                    placeholder="••••••••••••"
                                    style={{ paddingRight: '44px' }}
                                    autoComplete="current-password"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    style={{
                                        position: 'absolute',
                                        right: '12px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--text-muted)',
                                        cursor: 'pointer',
                                        padding: '4px'
                                    }}
                                >
                                    <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={isSubmitting}
                            style={{ width: '100%', padding: '16px', fontSize: '1.1rem', marginTop: '6px' }}
                        >
                            <i className={`fas ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-sign-in-alt'}`}></i>
                            {isSubmitting ? 'Authenticating...' : 'Secure Login'}
                        </button>
                    </form>
                ) : (
                    otpStep === 1 ? (
                        <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div>
                                <label className="input-label" htmlFor="otp-username">
                                    <i className="fas fa-user" style={{ marginRight: '8px' }}></i> Username
                                </label>
                                <input
                                    id="otp-username"
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="input-premium"
                                    placeholder="Enter your username"
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                className="btn-primary"
                                disabled={isSubmitting}
                                style={{ width: '100%', padding: '16px', fontSize: '1.1rem', marginTop: '6px' }}
                            >
                                <i className={`fas ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`}></i>
                                {isSubmitting ? 'Sending OTP...' : 'Send OTP'}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label className="input-label" htmlFor="otp-code">
                                    <i className="fas fa-key" style={{ marginRight: '8px' }}></i> Enter 6-Digit OTP for {username}
                                </label>
                                <input
                                    id="otp-code"
                                    type="text"
                                    inputMode="numeric"
                                    value={enteredOtp}
                                    onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    className="input-premium"
                                    placeholder="Enter 6-digit OTP"
                                    maxLength="6"
                                    style={{ letterSpacing: '0.25em', fontSize: '1.2rem', textAlign: 'center', fontFamily: 'monospace' }}
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                className="btn-primary"
                                disabled={isSubmitting || enteredOtp.length < 6}
                                style={{ width: '100%', padding: '16px', fontSize: '1.1rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
                            >
                                <i className={`fas ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-check-circle'}`}></i>
                                {isSubmitting ? 'Verifying...' : 'Verify & Login'}
                            </button>
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => { setOtpStep(1); setError(''); setInfoMsg(''); setDemoOtpPreview(''); }}
                                    style={{ flex: 1, padding: '12px', fontSize: '0.95rem' }}
                                >
                                    <i className="fas fa-arrow-left"></i> Back
                                </button>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    disabled={resendCooldown > 0 || isSubmitting}
                                    onClick={() => handleSendOtp()}
                                    style={{ flex: 1, padding: '12px', fontSize: '0.95rem' }}
                                >
                                    <i className="fas fa-redo"></i> {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend OTP'}
                                </button>
                            </div>
                        </form>
                    )
                )}

                {/* Quick Demo Helpers for User Assessment */}
                <div style={{
                    marginTop: '28px',
                    paddingTop: '20px',
                    borderTop: '1px solid var(--border-glass)'
                }}>
                    <span style={{
                        display: 'block',
                        fontSize: '0.8rem',
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        marginBottom: '12px',
                        textAlign: 'center'
                    }}>
                        Access Credentials
                    </span>

                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => handleQuickFill('admin', 'password123')}
                            style={{
                                background: 'rgba(99, 102, 241, 0.15)',
                                border: '1px solid rgba(99, 102, 241, 0.4)',
                                color: '#a855f7',
                                padding: '8px 14px',
                                borderRadius: '10px',
                                fontSize: '0.85rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(99, 102, 241, 0.25)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(99, 102, 241, 0.15)'}
                        >
                            <i className="fas fa-user-cog"></i> Admin
                        </button>

                        <button
                            type="button"
                            onClick={() => handleQuickFill('student', 'student123')}
                            style={{
                                background: 'rgba(16, 185, 129, 0.15)',
                                border: '1px solid rgba(16, 185, 129, 0.4)',
                                color: '#10b981',
                                padding: '8px 14px',
                                borderRadius: '10px',
                                fontSize: '0.85rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(16, 185, 129, 0.25)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(16, 185, 129, 0.15)'}
                        >
                            <i className="fas fa-user-graduate"></i> JEE/NEET/CET Student
                        </button>

                        <button
                            type="button"
                            onClick={() => handleQuickFill('student10', 'student123')}
                            style={{
                                background: 'rgba(236, 72, 153, 0.15)',
                                border: '1px solid rgba(236, 72, 153, 0.4)',
                                color: '#f472b6',
                                padding: '8px 14px',
                                borderRadius: '10px',
                                fontSize: '0.85rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(236, 72, 153, 0.25)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(236, 72, 153, 0.15)'}
                        >
                            <i className="fas fa-child"></i> School Student
                        </button>

                        <button
                            type="button"
                            onClick={() => handleQuickFill('physics_teacher', 'physics123')}
                            style={{
                                background: 'rgba(168, 85, 247, 0.15)',
                                border: '1px solid rgba(168, 85, 247, 0.4)',
                                color: '#c084fc',
                                padding: '8px 14px',
                                borderRadius: '10px',
                                fontSize: '0.85rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(168, 85, 247, 0.25)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(168, 85, 247, 0.15)'}
                        >
                            <i className="fas fa-chalkboard-teacher"></i> Teacher
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
