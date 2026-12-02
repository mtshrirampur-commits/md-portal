function formatExamTime(seconds) {
    const safeSec = Math.max(0, Number(seconds) || 0);
    const h = Math.floor(safeSec / 3600);
    const m = Math.floor((safeSec % 3600) / 60);
    const s = safeSec % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function normalizeAnswersMap(answers) {
    const answersMap = {};
    if (Array.isArray(answers)) {
        answers.forEach((ans, idx) => {
            if (ans !== -1 && ans !== undefined && ans !== null) {
                answersMap[idx] = ans;
            }
        });
    } else if (answers && typeof answers === 'object') {
        Object.entries(answers).forEach(([idx, ans]) => {
            if (ans !== -1 && ans !== undefined && ans !== null) {
                answersMap[Number(idx)] = ans;
            }
        });
    }
    return answersMap;
}

function useExamProctoring({ isStarted, isSubmitted, isReviewMode, onAutoSubmit }) {
    const [warnings, setWarnings] = React.useState(0);
    const [showCheatWarning, setShowCheatWarning] = React.useState(false);
    const warningsRef = React.useRef(0);
    const showCheatWarningRef = React.useRef(false);
    const onAutoSubmitRef = React.useRef(onAutoSubmit);
    onAutoSubmitRef.current = onAutoSubmit;

    const dismissWarning = () => {
        showCheatWarningRef.current = false;
        setShowCheatWarning(false);
        try {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
        } catch (e) {}
    };

    React.useEffect(() => {
        if (!isStarted || isSubmitted || isReviewMode) return;

        let lastInfractionTime = 0;
        const triggerWarning = (reason) => {
            const now = Date.now();
            if (now - lastInfractionTime < 1000) return;
            lastInfractionTime = now;

            const nextWarnings = warningsRef.current + 1;
            warningsRef.current = nextWarnings;
            setWarnings(nextWarnings);

            if (nextWarnings > 3) {
                showCheatWarningRef.current = false;
                setShowCheatWarning(false);
                try {
                    if (document.fullscreenElement && document.exitFullscreen) {
                        document.exitFullscreen().catch(() => {});
                    }
                } catch (e) {}
                if (onAutoSubmitRef.current) {
                    onAutoSubmitRef.current(`Maximum proctoring warnings exceeded (${reason}). Exam auto-submitted.`);
                }
            } else {
                showCheatWarningRef.current = true;
                setShowCheatWarning(true);
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                triggerWarning('Navigating away from the examination window');
            }
        };

        const handleBlur = () => {
            if (!showCheatWarningRef.current) {
                triggerWarning('Losing browser focus');
            }
        };

        const handleFullscreenChange = () => {
            const isFullscreenNow = !!(
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.mozFullScreenElement ||
                document.msFullscreenElement
            );
            if (!isFullscreenNow) {
                triggerWarning('Exiting fullscreen mode');
            }
        };

        const preventDefaultAction = (e) => e.preventDefault();
        const handleKeyDown = (e) => {
            const isCtrl = e.ctrlKey || e.metaKey;
            if (
                e.key === 'F12' ||
                (isCtrl && ['c', 'v', 'x', 'u', 's'].includes(e.key.toLowerCase())) ||
                (isCtrl && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))
            ) {
                e.preventDefault();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('blur', handleBlur);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('contextmenu', preventDefaultAction);
        document.addEventListener('selectstart', preventDefaultAction);
        document.addEventListener('copy', preventDefaultAction);
        document.addEventListener('cut', preventDefaultAction);
        document.addEventListener('paste', preventDefaultAction);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('blur', handleBlur);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('contextmenu', preventDefaultAction);
            document.removeEventListener('selectstart', preventDefaultAction);
            document.removeEventListener('copy', preventDefaultAction);
            document.removeEventListener('cut', preventDefaultAction);
            document.removeEventListener('paste', preventDefaultAction);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isStarted, isSubmitted, isReviewMode]);

    return { warnings, showCheatWarning, dismissWarning };
}

function PreExamSecurityScreen({ exam, onStart, onCancel }) {
    const enterAndStart = () => {
        try {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen()
                    .then(() => onStart())
                    .catch(() => onStart());
                return;
            }
        } catch (e) {}
        onStart();
    };

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', width: '100%', position: 'fixed', top: 0, left: 0, zIndex: 9999, background: 'var(--bg-gradient)', color: 'white', fontFamily: 'Outfit, sans-serif', padding: '20px', overflowY: 'auto' }}>
            <div className="glass-panel animate-fade-in" style={{ padding: '40px', maxWidth: '600px', width: '100%', textAlign: 'center', border: '1px solid var(--border-glass)', background: '#111827' }}>
                <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.15)', border: '2px solid var(--primary-color)', color: 'var(--primary-color)', margin: '0 auto 24px auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem' }}>
                    <i className="fas fa-shield-alt"></i>
                </div>

                <h2 style={{ fontSize: '1.9rem', color: 'white', marginBottom: '8px', fontWeight: '800' }}>
                    Security Verification Check
                </h2>
                <p style={{ color: '#a855f7', fontWeight: '600', marginBottom: '12px' }}>{exam.title}</p>

                <p style={{ color: 'var(--text-muted)', fontSize: '1rem', marginBottom: '28px', lineHeight: '1.6' }}>
                    To ensure exam integrity, this examination uses proctoring. Please review the rules before starting:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left', marginBottom: '32px', background: 'rgba(255, 255, 255, 0.03)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                        <i className="fas fa-expand" style={{ color: '#10b981', fontSize: '1.2rem', marginTop: '4px' }}></i>
                        <div>
                            <strong style={{ color: 'white', display: 'block' }}>Mandatory Fullscreen Mode</strong>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>The exam must be taken in fullscreen. Exiting fullscreen triggers a warning strike.</span>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                        <i className="fas fa-eye" style={{ color: '#3b82f6', fontSize: '1.2rem', marginTop: '4px' }}></i>
                        <div>
                            <strong style={{ color: 'white', display: 'block' }}>Active Window Focus</strong>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Switching tabs or losing window focus logs a warning strike (auto-submit after 3 strikes).</span>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                        <i className="fas fa-ban" style={{ color: '#f59e0b', fontSize: '1.2rem', marginTop: '4px' }}></i>
                        <div>
                            <strong style={{ color: 'white', display: 'block' }}>Copy-Paste &amp; Right-Click Blocked</strong>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Text copying, selection, and developer shortcuts are disabled during the test.</span>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <button
                        onClick={enterAndStart}
                        className="btn-primary hover-scale"
                        style={{ padding: '16px 32px', fontSize: '1.1rem', width: '100%', borderRadius: '12px' }}
                    >
                        <i className="fas fa-play"></i> Agree &amp; Start Exam (Enter Fullscreen)
                    </button>
                    <button
                        onClick={onCancel}
                        className="btn-secondary"
                        style={{ padding: '12px 24px', fontSize: '0.95rem', width: '100%', borderRadius: '12px' }}
                    >
                        <i className="fas fa-arrow-left"></i> Cancel &amp; Return to Dashboard
                    </button>
                </div>
            </div>
        </div>
    );
}

function CheatWarningOverlay({ warnings, onResume }) {
    return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.85)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
            <div className="glass-panel" style={{ padding: '40px', maxWidth: '500px', width: '100%', textAlign: 'center', border: '2px solid #ef4444', background: '#111827' }}>
                <i className="fas fa-exclamation-triangle" style={{ fontSize: '4rem', color: '#ef4444', marginBottom: '20px' }}></i>
                <h2 style={{ color: 'white', marginBottom: '16px' }}>Warning {warnings} of 3</h2>
                <p style={{ color: '#9ca3af', fontSize: '1.05rem', marginBottom: '24px' }}>
                    Navigating away from the examination window is strictly prohibited. If you exceed 3 warnings, your exam will be automatically submitted.
                </p>
                <button
                    onClick={onResume}
                    className="btn-primary"
                    style={{ background: '#ef4444', border: 'none', padding: '12px 32px' }}
                >
                    Re-Enter Fullscreen &amp; Resume
                </button>
            </div>
        </div>
    );
}

function ExamScorecard({ exam, resultData, setIsReviewMode, onFinish, autoSubmitNotice }) {
    const getExamTopicAnalytics = () => {
        if (!exam || !Array.isArray(exam.questions) || !resultData || !resultData.answers) return [];
        const topicStats = {};

        exam.questions.forEach((q, index) => {
            const topic = q.topic || 'General';
            if (!topicStats[topic]) {
                topicStats[topic] = {
                    topicName: topic,
                    totalQuestions: 0,
                    correctQuestions: 0
                };
            }
            topicStats[topic].totalQuestions += 1;
            const userAns = resultData.answers[index] !== undefined ? resultData.answers[index] : -1;
            if (userAns === q.correctOption) {
                topicStats[topic].correctQuestions += 1;
            }
        });

        return Object.values(topicStats).map(stat => ({
            ...stat,
            accuracy: stat.totalQuestions > 0 ? (stat.correctQuestions / stat.totalQuestions) * 100 : 0
        }));
    };

    const pct = Number(resultData.percentage || 0);

    return (
        <div style={{ padding: '40px 0' }}>
            <div style={{ maxWidth: '800px', margin: '0 auto', padding: '0 24px' }}>
                <div className="glass-panel animate-fade-in" style={{ padding: '48px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
                    {autoSubmitNotice && (
                        <div style={{ background: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', padding: '12px 16px', borderRadius: '12px', marginBottom: '24px', fontSize: '0.9rem' }}>
                            <i className="fas fa-shield-alt" style={{ marginRight: '8px' }}></i>
                            {autoSubmitNotice}
                        </div>
                    )}

                    <div style={{
                        width: '84px',
                        height: '84px',
                        borderRadius: '50%',
                        background: resultData.passed ? 'var(--success-bg)' : 'var(--danger-bg)',
                        color: resultData.passed ? 'var(--success-color)' : 'var(--danger-color)',
                        margin: '0 auto 24px auto',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '3rem',
                        border: `2px solid ${resultData.passed ? 'var(--success-color)' : 'var(--danger-color)'}`
                    }}>
                        <i className={resultData.passed ? "fas fa-trophy" : "fas fa-times-circle"}></i>
                    </div>

                    <span className={`badge ${resultData.passed ? 'badge-success' : 'badge-danger'}`} style={{ marginBottom: '16px', fontSize: '1rem', padding: '8px 20px' }}>
                        {resultData.passed ? 'Excellent! Exam Passed' : 'Needs Improvement - Minimum Score Not Met'}
                    </span>

                    <h1 style={{ fontSize: '2.2rem', color: 'white', marginBottom: '16px' }}>
                        {exam.title}
                    </h1>

                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                        gap: '32px',
                        padding: '24px 0',
                        borderTop: '1px solid var(--border-glass)',
                        borderBottom: '1px solid var(--border-glass)',
                        margin: '32px 0'
                    }}>
                        <div>
                            <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Secured Score</span>
                            <span style={{ fontSize: '2.5rem', fontWeight: '800', color: resultData.passed ? '#10b981' : '#ef4444', fontFamily: 'Outfit' }}>
                                {resultData.score} <span style={{ fontSize: '1.2rem', color: 'var(--text-muted)' }}>/ {resultData.totalMarks}</span>
                            </span>
                        </div>
                        <div>
                            <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Percentage</span>
                            <span style={{ fontSize: '2.5rem', fontWeight: '800', color: 'white', fontFamily: 'Outfit' }}>
                                {pct.toFixed(1)}%
                            </span>
                        </div>
                        <div>
                            <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Passing Target</span>
                            <span style={{ fontSize: '2.5rem', fontWeight: '800', color: 'var(--text-muted)', fontFamily: 'Outfit' }}>
                                {exam.passingMarks} pts
                            </span>
                        </div>
                    </div>

                    {Array.isArray(resultData.timeSpent) && resultData.timeSpent.length > 0 && (
                        <div className="glass-panel animate-fade-in" style={{ marginTop: '32px', padding: '32px', textAlign: 'left', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)', marginBottom: '32px' }}>
                            <h3 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <i className="fas fa-chart-bar" style={{ color: 'var(--primary-color)' }}></i> Question-Level Time Analytics
                            </h3>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '32px' }}>
                                <div className="glass-panel" style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)' }}>
                                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Avg Time / Question</span>
                                    <span style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'white', fontFamily: 'Outfit' }}>
                                        {(() => {
                                            const total = resultData.timeSpent.reduce((a, b) => a + b, 0);
                                            const avg = total / resultData.timeSpent.length;
                                            return `${Math.floor(avg / 60)}m ${Math.floor(avg % 60)}s`;
                                        })()}
                                    </span>
                                </div>
                                <div className="glass-panel" style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)' }}>
                                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Time Spent Bottlenecks</span>
                                    <span style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#ef4444', fontFamily: 'Outfit' }}>
                                        {resultData.timeSpent.filter(t => t > 120).length} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>questions (&gt;2m)</span>
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {resultData.timeSpent.map((time, idx) => {
                                    const minutes = Math.floor(time / 60);
                                    const seconds = time % 60;
                                    const percent = Math.min((time / 180) * 100, 100);

                                    let barColor = '#10b981';
                                    let textColor = '#10b981';
                                    if (time > 120) {
                                        barColor = '#ef4444';
                                        textColor = '#ef4444';
                                    } else if (time > 45) {
                                        barColor = '#f59e0b';
                                        textColor = '#f59e0b';
                                    }

                                    return (
                                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            <span style={{ width: '40px', fontWeight: 'bold', color: 'rgba(255, 255, 255, 0.6)' }}>Q{idx + 1}</span>
                                            <div style={{ flex: 1, height: '8px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                                                <div style={{ width: `${percent}%`, height: '100%', background: barColor, borderRadius: '4px', transition: 'width 1s ease' }}></div>
                                            </div>
                                            <span style={{ width: '70px', textAlign: 'right', fontSize: '0.9rem', fontWeight: '600', color: textColor, fontFamily: 'monospace' }}>
                                                {minutes > 0 ? `${minutes}m ` : ''}{seconds}s
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {(() => {
                        const topicAnalytics = getExamTopicAnalytics();
                        if (topicAnalytics.length === 0) return null;

                        const weakTopics = topicAnalytics.filter(t => t.accuracy < 50);

                        return (
                            <div className="glass-panel animate-fade-in" style={{ marginTop: '32px', padding: '32px', textAlign: 'left', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)', marginBottom: '32px' }}>
                                <h3 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <i className="fas fa-bullseye text-gradient"></i> Conceptual Topic Breakdown
                                </h3>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '24px' }}>
                                    Your accuracy performance mapped to distinct chapters in this test paper.
                                </p>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px', marginBottom: '28px' }}>
                                    {topicAnalytics.map(t => {
                                        let barColor = 'var(--warning-color)';
                                        let statusColor = 'var(--warning-color)';
                                        if (t.accuracy >= 70) {
                                            barColor = 'var(--success-color)';
                                            statusColor = 'var(--success-color)';
                                        } else if (t.accuracy < 50) {
                                            barColor = 'var(--danger-color)';
                                            statusColor = 'var(--danger-color)';
                                        }

                                        return (
                                            <div key={t.topicName} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                                                    <span style={{ fontWeight: '600', color: 'white' }}>{t.topicName}</span>
                                                    <span style={{ fontWeight: 'bold', color: statusColor }}>{t.accuracy.toFixed(0)}% ({t.correctQuestions}/{t.totalQuestions} Qs)</span>
                                                </div>
                                                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                                                    <div style={{ width: `${t.accuracy}%`, height: '100%', background: barColor, borderRadius: '3px' }}></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '18px', borderRadius: '12px', borderLeft: `4px solid ${weakTopics.length > 0 ? 'var(--danger-color)' : 'var(--success-color)'}` }}>
                                    {weakTopics.length > 0 ? (
                                        <div>
                                            <h5 style={{ margin: '0 0 6px 0', color: 'var(--danger-color)', fontWeight: '700', fontSize: '0.95rem' }}>
                                                <i className="fas fa-exclamation-triangle" style={{ marginRight: '6px' }}></i> Concept Study Recommendation
                                            </h5>
                                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                                                You need to focus on <strong>{weakTopics.map(w => w.topicName).join(', ')}</strong> where accuracy was below 50%. Review the detailed solutions and practice related DPPs to build strength!
                                            </p>
                                        </div>
                                    ) : (
                                        <div>
                                            <h5 style={{ margin: '0 0 6px 0', color: 'var(--success-color)', fontWeight: '700', fontSize: '0.95rem' }}>
                                                <i className="fas fa-graduation-cap" style={{ marginRight: '6px' }}></i> Excellent Conceptual Control!
                                            </h5>
                                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                                                Spectacular work! You have shown solid command across all exam topics. Continue this academy momentum!
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}

                    <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button
                            onClick={() => setIsReviewMode(true)}
                            className="btn-primary"
                            style={{ padding: '16px 36px', fontSize: '1.1rem' }}
                        >
                            <i className="fas fa-clipboard-check"></i> Review Detailed Solutions
                        </button>
                        <button
                            onClick={onFinish}
                            className="btn-secondary"
                            style={{ padding: '16px 36px', fontSize: '1.1rem' }}
                        >
                            <i className="fas fa-arrow-left"></i> Return to My Dashboard
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function UploadedExamTaking({ exam, currentUser, onFinish, onLogout, retrospectiveResult = null }) {
    const [selectedAnswers, setSelectedAnswers] = React.useState(() =>
        retrospectiveResult ? normalizeAnswersMap(retrospectiveResult.answers) : {}
    );
    const [timeLeft, setTimeLeft] = React.useState((Number(exam.durationMinutes) || 10) * 60);
    const [isSubmitted, setIsSubmitted] = React.useState(!!retrospectiveResult);
    const [resultData, setResultData] = React.useState(retrospectiveResult);
    const [isReviewMode, setIsReviewMode] = React.useState(!!retrospectiveResult);
    const [isStarted, setIsStarted] = React.useState(!!retrospectiveResult);
    const [showConfirmModal, setShowConfirmModal] = React.useState(false);
    const [autoSubmitNotice, setAutoSubmitNotice] = React.useState('');
    const [mobileTab, setMobileTab] = React.useState('paper'); // 'paper' | 'bubble'

    const selectedAnswersRef = React.useRef(selectedAnswers);
    selectedAnswersRef.current = selectedAnswers;
    const isSubmittedRef = React.useRef(isSubmitted);
    isSubmittedRef.current = isSubmitted;
    const submitExamRef = React.useRef(null);

    const handleSubmitExam = async (isAutoSubmit = false, reasonText = '') => {
        if (isSubmittedRef.current) return;
        setShowConfirmModal(false);

        const currentAnswers = selectedAnswersRef.current;
        let totalScore = 0;
        const answersArray = [];

        exam.questions.forEach((q, index) => {
            const userAns = currentAnswers[index] !== undefined ? currentAnswers[index] : -1;
            answersArray.push(userAns);
            if (userAns === q.correctOption) {
                totalScore += Number(q.marks) || 0;
            }
        });

        const totalMarks = Number(exam.totalMarks) || exam.questions.reduce((acc, q) => acc + (Number(q.marks) || 0), 0) || 1;
        const percentage = Number(((totalScore / totalMarks) * 100).toFixed(2));
        const passed = totalScore >= (Number(exam.passingMarks) || 0);

        const newResult = {
            id: 'res-' + Date.now(),
            studentId: String(currentUser.id),
            studentName: currentUser.name,
            examId: exam.id,
            examTitle: exam.title,
            score: totalScore,
            totalMarks: totalMarks,
            percentage: percentage,
            passed: passed,
            date: new Date().toLocaleDateString(),
            answers: answersArray
        };

        if (isAutoSubmit && reasonText) {
            setAutoSubmitNotice(reasonText);
        }

        try {
            const savedResult = await api.submitResult(newResult);
            setResultData(savedResult);
            setIsSubmitted(true);
            try {
                if (document.fullscreenElement && document.exitFullscreen) {
                    document.exitFullscreen().catch(() => {});
                }
            } catch (e) {}
        } catch (err) {
            console.error('Failed to submit exam result:', err);
            setResultData(newResult);
            setIsSubmitted(true);
        }
    };

    submitExamRef.current = handleSubmitExam;

    React.useEffect(() => {
        if (!isStarted || isSubmitted || isReviewMode) return;
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    if (submitExamRef.current) {
                        submitExamRef.current(true, 'Time expired. Your exam was automatically submitted.');
                    }
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [isStarted, isSubmitted, isReviewMode]);

    const { warnings, showCheatWarning, dismissWarning } = useExamProctoring({
        isStarted,
        isSubmitted,
        isReviewMode,
        onAutoSubmit: (reason) => {
            if (submitExamRef.current) submitExamRef.current(true, reason);
        }
    });

    const handleSelectOption = (qIndex, optionIndex) => {
        if (isSubmitted || isReviewMode) return;
        setSelectedAnswers(prev => ({
            ...prev,
            [qIndex]: optionIndex
        }));
    };

    if (isSubmitted && resultData && !isReviewMode) {
        return (
            <ExamScorecard
                exam={exam}
                resultData={resultData}
                setIsReviewMode={setIsReviewMode}
                onFinish={onFinish}
                autoSubmitNotice={autoSubmitNotice}
            />
        );
    }

    if (!isStarted) {
        return <PreExamSecurityScreen exam={exam} onStart={() => setIsStarted(true)} onCancel={onFinish} />;
    }

    const fileTypeLower = String(exam.fileType || '').toLowerCase();
    const isImage = ['jpeg', 'jpg', 'gif', 'png', 'webp'].includes(fileTypeLower) ||
        (exam.fileUrl && /\.(jpeg|jpg|gif|png|webp)$/i.test(exam.fileUrl));
    const isWord = ['doc', 'docx'].includes(fileTypeLower) ||
        (exam.fileUrl && /\.(doc|docx)$/i.test(exam.fileUrl));

    const unansweredCount = exam.questions.length - Object.keys(selectedAnswers).length;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100%', position: 'fixed', top: 0, left: 0, zIndex: 9999, background: 'var(--bg-gradient)', color: 'white', fontFamily: 'Outfit, sans-serif' }}>
            {showCheatWarning && warnings <= 3 && (
                <CheatWarningOverlay warnings={warnings} onResume={dismissWarning} />
            )}

            {/* Header */}
            <div className="glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid var(--border-glass)', borderRadius: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                    <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exam.title}</h2>
                    {isReviewMode && <span className="badge badge-warning" style={{ padding: '4px 12px', flexShrink: 0 }}>Review Studio</span>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                    {!isReviewMode && (
                        <div className="glass-panel" style={{ padding: '6px 16px', borderRadius: '24px', display: 'flex', alignItems: 'center', gap: '8px', background: timeLeft <= 300 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.1)', border: timeLeft <= 300 ? '1px solid #ef4444' : '1px solid var(--border-glass)' }}>
                            <i className="fas fa-clock" style={{ color: timeLeft <= 300 ? '#ef4444' : '#3b82f6' }}></i>
                            <span style={{ fontSize: '1.1rem', fontWeight: 'bold', fontFamily: 'monospace', color: timeLeft <= 300 ? '#ef4444' : 'white' }}>
                                {formatExamTime(timeLeft)}
                            </span>
                        </div>
                    )}
                    {isReviewMode && (
                        <button onClick={onFinish} className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                            <i className="fas fa-arrow-left"></i> Exit Review
                        </button>
                    )}
                </div>
            </div>

            {/* Mobile Tab Selector - OMR Mode */}
            <div className="exam-mobile-tabs" style={{ display: 'none', background: 'rgba(0,0,0,0.3)', borderBottom: '1px solid var(--border-glass)' }}>
                <button
                    onClick={() => setMobileTab('paper')}
                    style={{
                        flex: 1,
                        padding: '14px',
                        background: mobileTab === 'paper' ? 'var(--primary-gradient)' : 'transparent',
                        color: 'white',
                        border: 'none',
                        fontWeight: 'bold',
                        fontSize: '0.95rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                    }}
                >
                    <i className="fas fa-file-alt"></i> Question Paper
                </button>
                <button
                    onClick={() => setMobileTab('bubble')}
                    style={{
                        flex: 1,
                        padding: '14px',
                        background: mobileTab === 'bubble' ? 'var(--primary-gradient)' : 'transparent',
                        color: 'white',
                        border: 'none',
                        fontWeight: 'bold',
                        fontSize: '0.95rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                    }}
                >
                    <i className="fas fa-list-ol"></i> Bubble Sheet ({Object.keys(selectedAnswers).length}/{exam.questions.length})
                </button>
            </div>

            <div className={`exam-workspace exam-show-${mobileTab}`} style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                {/* Left side: Document Viewer */}
                <div className="exam-left-pane" style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-glass)' }}>
                    <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRadius: '16px', overflow: 'hidden' }}>
                        <div style={{ background: '#1e293b', padding: '12px 20px', fontWeight: 'bold', borderBottom: '1px solid #334155', display: 'flex', alignItems: 'center', gap: '10px', color: '#e2e8f0' }}>
                            <i className="fas fa-file-alt" style={{ color: '#3b82f6' }}></i> Question Paper Viewer
                        </div>
                        {isWord ? (
                            <div style={{ padding: '60px 20px', textAlign: 'center', background: '#0f172a', color: '#e2e8f0', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                <i className="fas fa-file-word" style={{ fontSize: '4rem', color: '#3b82f6', marginBottom: '20px' }}></i>
                                <h3 style={{ marginBottom: '12px', fontSize: '1.5rem', color: 'white' }}>Word Document Reference</h3>
                                <p style={{ marginBottom: '24px', color: 'var(--text-muted)' }}>Please download this document to view the questions.</p>
                                <a href={exam.fileUrl} download className="btn-primary" target="_blank" rel="noreferrer" style={{ textDecoration: 'none', padding: '12px 32px', borderRadius: '24px' }}>
                                    <i className="fas fa-download"></i> Download Document
                                </a>
                            </div>
                        ) : isImage ? (
                            <div style={{ overflow: 'auto', textAlign: 'center', padding: '20px', flex: 1, background: '#0f172a' }}>
                                <img src={exam.fileUrl} alt="Exam Paper" style={{ maxWidth: '100%', height: 'auto', borderRadius: '8px' }} />
                            </div>
                        ) : (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                <div style={{ padding: '8px', background: '#1e293b', borderBottom: '1px solid #334155', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>If the PDF doesn't load below:</span>
                                    <a href={exam.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ padding: '6px 16px', fontSize: '0.85rem', textDecoration: 'none', borderRadius: '20px' }}>
                                        <i className="fas fa-external-link-alt"></i> Open PDF in New Tab
                                    </a>
                                </div>
                                <iframe src={exam.fileUrl} style={{ width: '100%', height: '100%', border: 'none', flex: 1, background: '#fff' }} title="Exam Paper" />
                            </div>
                        )}
                    </div>
                </div>

                {/* Right side: OMR Bubble Sheet */}
                <div className="exam-right-pane" style={{ width: '400px', display: 'flex', flexDirection: 'column', background: 'rgba(0,0,0,0.2)' }}>
                    <div style={{ padding: '20px', borderBottom: '1px solid var(--border-glass)' }}>
                        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', color: 'white' }}>
                            <i className="fas fa-list-ol" style={{ color: 'var(--primary-color)' }}></i> OMR Answer Sheet
                        </h3>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {exam.questions.map((q, qIndex) => {
                                const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
                                const optionsCount = q.options && q.options.length > 0 ? q.options.length : 4;

                                return (
                                    <div key={qIndex} className="glass-panel" style={{ padding: '16px', borderRadius: '12px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', alignItems: 'center' }}>
                                            <strong style={{ fontSize: '1.1rem', color: 'white' }}>Q{qIndex + 1}.</strong>
                                            <span className="badge badge-primary">{q.marks} Marks</span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                                            {Array.from({ length: optionsCount }).map((_, optIdx) => {
                                                const isSelected = selectedAnswers[qIndex] === optIdx;
                                                let bg = 'rgba(255,255,255,0.05)';
                                                let border = '2px solid rgba(255,255,255,0.2)';
                                                const color = 'white';

                                                if (isReviewMode) {
                                                    if (q.correctOption === optIdx) {
                                                        bg = '#10b981'; border = '2px solid #10b981';
                                                    } else if (isSelected && q.correctOption !== optIdx) {
                                                        bg = '#ef4444'; border = '2px solid #ef4444';
                                                    }
                                                } else if (isSelected) {
                                                    bg = '#3b82f6'; border = '2px solid #3b82f6';
                                                }

                                                return (
                                                    <button
                                                        key={optIdx}
                                                        type="button"
                                                        onClick={() => handleSelectOption(qIndex, optIdx)}
                                                        disabled={isReviewMode}
                                                        style={{
                                                            width: '40px', height: '40px', borderRadius: '50%',
                                                            background: bg, border: border, color: color,
                                                            cursor: isReviewMode ? 'default' : 'pointer',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                            fontWeight: 'bold', transition: 'all 0.2s'
                                                        }}
                                                        className={!isReviewMode ? "hover-scale" : ""}
                                                    >
                                                        {labels[optIdx]}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {isReviewMode && q.solutionExplanation && (
                                            <div style={{ marginTop: '10px', fontSize: '0.82rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '8px' }}>
                                                {q.solutionExplanation}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ padding: '20px', borderTop: '1px solid var(--border-glass)', background: 'rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem', marginBottom: '12px' }}>
                            <span>Attempted</span>
                            <span>{Object.keys(selectedAnswers).length} / {exam.questions.length}</span>
                        </div>
                        {!isReviewMode ? (
                            <button
                                onClick={() => setShowConfirmModal(true)}
                                className="btn-primary"
                                style={{ width: '100%', padding: '16px', fontSize: '1.1rem', background: 'var(--success-color)', borderRadius: '12px' }}
                            >
                                <i className="fas fa-check-double"></i> Submit Exam
                            </button>
                        ) : (
                            <button
                                onClick={onFinish}
                                className="btn-primary"
                                style={{ width: '100%', padding: '16px', fontSize: '1.1rem', borderRadius: '12px' }}
                            >
                                <i className="fas fa-sign-out-alt"></i> Exit Review
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* In-App Confirmation Modal (avoids window.confirm blur trigger) */}
            {showConfirmModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
                    <div className="glass-panel" style={{ background: '#111827', width: '100%', maxWidth: '440px', padding: '28px', border: '1px solid var(--border-glass)' }}>
                        <h3 style={{ color: 'white', marginBottom: '12px' }}>Confirm Exam Submission</h3>
                        <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
                            You have attempted <strong style={{ color: 'white' }}>{Object.keys(selectedAnswers).length}</strong> out of <strong style={{ color: 'white' }}>{exam.questions.length}</strong> questions
                            {unansweredCount > 0 ? ` (${unansweredCount} unanswered)` : ''}. Are you sure you want to submit?
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                            <button onClick={() => setShowConfirmModal(false)} className="btn-secondary" style={{ padding: '10px 20px' }}>
                                Cancel
                            </button>
                            <button onClick={() => handleSubmitExam(false)} className="btn-primary" style={{ padding: '10px 20px', background: 'var(--success-color)' }}>
                                Yes, Submit Exam
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function NTAExamTaking({ exam, currentUser, onFinish, onLogout, retrospectiveResult = null }) {
    const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState(0);
    const [selectedAnswers, setSelectedAnswers] = React.useState(() =>
        retrospectiveResult ? normalizeAnswersMap(retrospectiveResult.answers) : {}
    );

    const [questionStatuses, setQuestionStatuses] = React.useState(() => {
        const statuses = {};
        const initialMap = retrospectiveResult ? normalizeAnswersMap(retrospectiveResult.answers) : {};
        for (let i = 0; i < exam.questions.length; i++) {
            if (retrospectiveResult) {
                statuses[i] = initialMap[i] !== undefined ? 'answered' : 'not_answered';
            } else {
                statuses[i] = 'not_visited';
            }
        }
        if (!retrospectiveResult && exam.questions.length > 0) {
            statuses[0] = 'not_answered';
        }
        return statuses;
    });

    const [timeLeft, setTimeLeft] = React.useState((Number(exam.durationMinutes) || 10) * 60);
    const [isSubmitted, setIsSubmitted] = React.useState(!!retrospectiveResult);
    const [resultData, setResultData] = React.useState(retrospectiveResult);
    const [isReviewMode, setIsReviewMode] = React.useState(!!retrospectiveResult);
    const [showSummaryModal, setShowSummaryModal] = React.useState(false);
    const [autoSubmitNotice, setAutoSubmitNotice] = React.useState('');
    const [statusHint, setStatusHint] = React.useState('');
    const [isStarted, setIsStarted] = React.useState(!!retrospectiveResult);
    const [timeSpent, setTimeSpent] = React.useState(() => new Array(exam.questions.length).fill(0));
    const [isPaletteOpen, setIsPaletteOpen] = React.useState(false);

    const currentQuestionIndexRef = React.useRef(currentQuestionIndex);
    currentQuestionIndexRef.current = currentQuestionIndex;
    const selectedAnswersRef = React.useRef(selectedAnswers);
    selectedAnswersRef.current = selectedAnswers;
    const timeSpentRef = React.useRef(timeSpent);
    timeSpentRef.current = timeSpent;
    const isSubmittedRef = React.useRef(isSubmitted);
    isSubmittedRef.current = isSubmitted;
    const submitExamRef = React.useRef(null);

    const handleSubmitExam = async (isAutoSubmit = false, reasonText = '') => {
        if (isSubmittedRef.current) return;
        setShowSummaryModal(false);

        const currentAnswers = selectedAnswersRef.current;
        let totalScore = 0;
        const answersArray = [];

        exam.questions.forEach((q, index) => {
            const userAns = currentAnswers[index] !== undefined ? currentAnswers[index] : -1;
            answersArray.push(userAns);
            if (userAns === q.correctOption) {
                totalScore += Number(q.marks) || 0;
            }
        });

        const totalMarks = Number(exam.totalMarks) || exam.questions.reduce((acc, q) => acc + (Number(q.marks) || 0), 0) || 1;
        const percentage = Number(((totalScore / totalMarks) * 100).toFixed(2));
        const passed = totalScore >= (Number(exam.passingMarks) || 0);

        const newResult = {
            id: 'res-' + Date.now(),
            studentId: String(currentUser.id),
            studentName: currentUser.name,
            examId: exam.id,
            examTitle: exam.title,
            score: totalScore,
            totalMarks: totalMarks,
            percentage: percentage,
            passed: passed,
            date: new Date().toLocaleDateString(),
            answers: answersArray,
            timeSpent: timeSpentRef.current
        };

        if (isAutoSubmit && reasonText) {
            setAutoSubmitNotice(reasonText);
        }

        try {
            const savedResult = await api.submitResult(newResult);
            setResultData(savedResult);
            setIsSubmitted(true);
            try {
                if (document.fullscreenElement && document.exitFullscreen) {
                    document.exitFullscreen().catch(() => {});
                }
            } catch (e) {}
        } catch (err) {
            console.error('Failed to submit exam result:', err);
            setResultData(newResult);
            setIsSubmitted(true);
        }
    };

    submitExamRef.current = handleSubmitExam;

    React.useEffect(() => {
        if (!isStarted || isSubmitted || isReviewMode) return;
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    if (submitExamRef.current) {
                        submitExamRef.current(true, 'Time expired. Your exam was automatically submitted.');
                    }
                    return 0;
                }
                return prev - 1;
            });
            setTimeSpent(prev => {
                const idx = currentQuestionIndexRef.current;
                if (prev[idx] === undefined) return prev;
                const next = [...prev];
                next[idx] += 1;
                return next;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [isStarted, isSubmitted, isReviewMode]);

    const { warnings, showCheatWarning, dismissWarning } = useExamProctoring({
        isStarted,
        isSubmitted,
        isReviewMode,
        onAutoSubmit: (reason) => {
            if (submitExamRef.current) submitExamRef.current(true, reason);
        }
    });

    const handleSelectOption = (optionIndex) => {
        if (isSubmitted || isReviewMode) return;
        setStatusHint('');
        setSelectedAnswers(prev => ({
            ...prev,
            [currentQuestionIndex]: optionIndex
        }));
    };

    const advanceToNext = (newStatuses) => {
        if (currentQuestionIndex < exam.questions.length - 1) {
            const nextIdx = currentQuestionIndex + 1;
            setCurrentQuestionIndex(nextIdx);
            if (newStatuses[nextIdx] === 'not_visited') {
                setQuestionStatuses({
                    ...newStatuses,
                    [nextIdx]: 'not_answered'
                });
            } else {
                setQuestionStatuses(newStatuses);
            }
        } else {
            setQuestionStatuses(newStatuses);
        }
    };

    const handleSaveAndNext = () => {
        setStatusHint('');
        const isAns = selectedAnswers[currentQuestionIndex] !== undefined;
        const newStatuses = { ...questionStatuses, [currentQuestionIndex]: isAns ? 'answered' : 'not_answered' };
        advanceToNext(newStatuses);
    };

    const handleClearResponse = () => {
        setStatusHint('');
        const newAnswers = { ...selectedAnswers };
        delete newAnswers[currentQuestionIndex];
        setSelectedAnswers(newAnswers);
        setQuestionStatuses(prev => ({ ...prev, [currentQuestionIndex]: 'not_answered' }));
    };

    const handleSaveAndMarkReview = () => {
        const isAns = selectedAnswers[currentQuestionIndex] !== undefined;
        if (!isAns) {
            setStatusHint('Please select an option first to Save & Mark for Review.');
            return;
        }
        setStatusHint('');
        const newStatuses = { ...questionStatuses, [currentQuestionIndex]: 'answered_marked' };
        advanceToNext(newStatuses);
    };

    const handleMarkReviewAndNext = () => {
        setStatusHint('');
        const isAns = selectedAnswers[currentQuestionIndex] !== undefined;
        const newStatuses = { ...questionStatuses, [currentQuestionIndex]: isAns ? 'answered_marked' : 'marked' };
        advanceToNext(newStatuses);
    };

    const jumpToQuestion = (idx) => {
        if (isSubmitted && !isReviewMode) return;
        setStatusHint('');
        const newStatuses = { ...questionStatuses };
        if (!isReviewMode && newStatuses[idx] === 'not_visited') {
            newStatuses[idx] = 'not_answered';
        }
        setQuestionStatuses(newStatuses);
        setCurrentQuestionIndex(idx);
        setIsPaletteOpen(false);
    };

    if (isSubmitted && resultData && !isReviewMode) {
        return (
            <ExamScorecard
                exam={exam}
                resultData={resultData}
                setIsReviewMode={setIsReviewMode}
                onFinish={onFinish}
                autoSubmitNotice={autoSubmitNotice}
            />
        );
    }

    if (!isStarted) {
        return <PreExamSecurityScreen exam={exam} onStart={() => setIsStarted(true)} onCancel={onFinish} />;
    }

    const counts = { not_visited: 0, not_answered: 0, answered: 0, marked: 0, answered_marked: 0 };
    Object.values(questionStatuses).forEach(status => {
        counts[status] = (counts[status] || 0) + 1;
    });

    const activeQuestion = exam.questions[currentQuestionIndex] || exam.questions[0];
    const hexClipPath = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

    const ntaStyles = {
        container: { display: 'flex', flexDirection: 'column', height: '100vh', width: '100%', position: 'fixed', top: 0, left: 0, zIndex: 9999, background: 'var(--bg-gradient)', color: '#f8fafc', fontFamily: 'Inter, sans-serif' },
        header: { display: 'flex', justifyContent: 'space-between', padding: '14px 24px', background: 'rgba(11, 15, 25, 0.95)', color: 'white', borderBottom: '2px solid rgba(168, 85, 247, 0.4)', alignItems: 'center', gap: '16px' },
        mainArea: { display: 'flex', flex: 1, overflow: 'hidden' },
        leftPane: { flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-glass)', background: 'rgba(17, 24, 39, 0.65)' },
        rightPane: { width: '320px', display: 'flex', flexDirection: 'column', background: 'rgba(11, 15, 25, 0.9)', borderLeft: '1px solid var(--border-glass)' },
        qHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid var(--border-glass)', background: 'rgba(0,0,0,0.35)' },
        qBody: { flex: 1, padding: '28px 24px', overflowY: 'auto', fontSize: '1.05rem' },
        bottomBar: { padding: '14px 24px', background: 'rgba(0,0,0,0.45)', borderTop: '1px solid var(--border-glass)', display: 'flex', gap: '10px', justifyContent: 'space-between', flexWrap: 'wrap' },
        btnSaveNext: { background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' },
        btnSaveMark: { background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' },
        btnMarkNext: { background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' },
        btnClear: { background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', border: '1px solid var(--border-glass)', padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' },
        submitBtn: { background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: 'white', border: 'none', padding: '16px', width: '100%', fontSize: '1.05rem', cursor: 'pointer', fontWeight: '700', marginTop: 'auto' }
    };

    return (
        <div className="nta-container" style={ntaStyles.container}>
            {showCheatWarning && warnings <= 3 && (
                <CheatWarningOverlay warnings={warnings} onResume={dismissWarning} />
            )}

            <div style={ntaStyles.header}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                    <h2 style={{ margin: 0, fontSize: '1.3rem', color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exam.title}</h2>
                    {isReviewMode && <span className="badge badge-warning" style={{ padding: '4px 10px', fontSize: '0.78rem', flexShrink: 0 }}>Review Mode</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                    {/* Mobile Grid Toggle Trigger */}
                    <button
                        className="show-on-mobile-block"
                        onClick={() => setIsPaletteOpen(true)}
                        style={{
                            display: 'none',
                            background: 'rgba(255, 255, 255, 0.12)',
                            border: '1px solid rgba(255, 255, 255, 0.25)',
                            color: 'white',
                            padding: '8px 14px',
                            borderRadius: '10px',
                            fontSize: '0.85rem',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                        }}
                    >
                        <i className="fas fa-th"></i> Grid
                    </button>

                    {!isReviewMode && (
                        <div style={{ textAlign: 'right', background: timeLeft <= 300 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.06)', padding: '6px 14px', borderRadius: '12px', border: timeLeft <= 300 ? '1px solid #ef4444' : '1px solid var(--border-glass)' }}>
                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase' }}>Time Left</div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 'bold', fontFamily: 'monospace', color: timeLeft <= 300 ? '#ef4444' : 'white' }}>{formatExamTime(timeLeft)}</div>
                        </div>
                    )}

                    <div className="hide-on-mobile" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ background: 'var(--primary-gradient)', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                            <i className="fas fa-user"></i>
                        </div>
                        <span style={{ fontWeight: '600', color: 'white' }}>{currentUser.name}</span>
                    </div>
                </div>
            </div>

            <div style={ntaStyles.mainArea}>
                <div className="nta-left-pane" style={ntaStyles.leftPane}>
                    <div style={ntaStyles.qHeader}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <h3 style={{ margin: 0, color: 'white', fontSize: '1.1rem' }}>Question No. {currentQuestionIndex + 1} of {exam.questions.length}</h3>
                            {activeQuestion.topic && <span className="badge badge-primary" style={{ fontSize: '0.72rem' }}>{activeQuestion.topic}</span>}
                        </div>
                        <span className="badge badge-warning" style={{ fontWeight: '700' }}>+{activeQuestion.marks || 0} Marks</span>
                    </div>

                    <div style={ntaStyles.qBody}>
                        <p style={{ fontSize: '1.2rem', marginBottom: '28px', fontWeight: '500', color: 'white', lineHeight: '1.6', whiteSpace: 'pre-line' }}>
                            {activeQuestion.questionText}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            {(activeQuestion.options || []).map((opt, idx) => {
                                const isSelected = selectedAnswers[currentQuestionIndex] === idx;
                                const optionLabel = String.fromCharCode(65 + idx);

                                let bg = 'rgba(255, 255, 255, 0.04)';
                                let border = '1px solid rgba(255, 255, 255, 0.14)';
                                let textColor = '#f8fafc';
                                if (isReviewMode) {
                                    if (activeQuestion.correctOption === idx) {
                                        bg = 'rgba(16, 185, 129, 0.18)';
                                        border = '2px solid #10b981';
                                        textColor = '#d1fae5';
                                    } else if (isSelected && activeQuestion.correctOption !== idx) {
                                        bg = 'rgba(239, 68, 68, 0.18)';
                                        border = '2px solid #ef4444';
                                        textColor = '#fee2e2';
                                    }
                                } else if (isSelected) {
                                    bg = 'rgba(99, 102, 241, 0.22)';
                                    border = '2px solid #818cf8';
                                    textColor = 'white';
                                }

                                return (
                                    <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 18px', border: border, background: bg, color: textColor, borderRadius: '12px', cursor: isReviewMode ? 'default' : 'pointer', transition: 'all 0.2s ease' }}>
                                        <input
                                            type="radio"
                                            name={`q-${currentQuestionIndex}`}
                                            checked={isSelected}
                                            onChange={() => handleSelectOption(idx)}
                                            disabled={isReviewMode}
                                            style={{ transform: 'scale(1.2)', accentColor: '#818cf8' }}
                                        />
                                        <span style={{ fontWeight: '700', color: '#a5b4fc', minWidth: '22px' }}>{optionLabel}.</span>
                                        <span style={{ fontSize: '1.05rem', flex: 1 }}>{opt}</span>
                                        {isReviewMode && activeQuestion.correctOption === idx && <i className="fas fa-check-circle" style={{ color: '#10b981', fontSize: '1.2rem' }}></i>}
                                        {isReviewMode && isSelected && activeQuestion.correctOption !== idx && <i className="fas fa-times-circle" style={{ color: '#ef4444', fontSize: '1.2rem' }}></i>}
                                    </label>
                                );
                            })}
                        </div>

                        {statusHint && (
                            <div style={{ marginTop: '16px', padding: '10px 14px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.35)', color: '#fbbf24', fontSize: '0.9rem' }}>
                                <i className="fas fa-info-circle" style={{ marginRight: '8px' }}></i>{statusHint}
                            </div>
                        )}

                        {isReviewMode && (
                            <div style={{ marginTop: '28px', padding: '20px', background: 'rgba(59, 130, 246, 0.12)', border: '1px solid rgba(59, 130, 246, 0.35)', borderRadius: '12px', color: '#e2e8f0' }}>
                                <h4 style={{ marginTop: 0, color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <i className="fas fa-lightbulb"></i> Solution Explanation
                                </h4>
                                <p style={{ whiteSpace: 'pre-line', margin: 0, marginTop: '10px', lineHeight: '1.6' }}>
                                    {activeQuestion.solutionExplanation || 'No explanation provided.'}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Footer Action Controls */}
                    {!isReviewMode ? (
                        <div style={ntaStyles.bottomBar}>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                <button style={ntaStyles.btnSaveNext} onClick={handleSaveAndNext}>Save &amp; Next</button>
                                <button style={ntaStyles.btnClear} onClick={handleClearResponse}>Clear</button>
                                <button style={ntaStyles.btnSaveMark} onClick={handleSaveAndMarkReview}>Save &amp; Mark Review</button>
                                <button style={ntaStyles.btnMarkNext} onClick={handleMarkReviewAndNext}>Mark Review &amp; Next</button>
                            </div>
                        </div>
                    ) : (
                        <div style={ntaStyles.bottomBar}>
                            <div style={{ display: 'flex', gap: '10px', width: '100%', justifyContent: 'space-between' }}>
                                <button
                                    style={{ ...ntaStyles.btnClear, opacity: currentQuestionIndex === 0 ? 0.5 : 1 }}
                                    onClick={() => jumpToQuestion(Math.max(0, currentQuestionIndex - 1))}
                                    disabled={currentQuestionIndex === 0}
                                >
                                    &laquo; Previous
                                </button>
                                <button
                                    style={{ ...ntaStyles.btnSaveNext, opacity: currentQuestionIndex === exam.questions.length - 1 ? 0.5 : 1 }}
                                    onClick={() => jumpToQuestion(Math.min(exam.questions.length - 1, currentQuestionIndex + 1))}
                                    disabled={currentQuestionIndex === exam.questions.length - 1}
                                >
                                    Next &raquo;
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Mobile Grid Drawer Backdrop Overlay */}
                <div
                    className={`nta-grid-overlay ${isPaletteOpen ? 'open' : ''}`}
                    onClick={() => setIsPaletteOpen(false)}
                />

                {/* Right side Question Palette Pane */}
                <div className={`nta-right-pane ${isPaletteOpen ? 'open' : ''}`} style={ntaStyles.rightPane}>
                    <div className="show-on-mobile-flex" style={{ display: 'none', justifyContent: 'flex-end', padding: '10px 15px', background: 'rgba(0,0,0,0.3)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <button
                            onClick={() => setIsPaletteOpen(false)}
                            className="btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        >
                            <i className="fas fa-times"></i> Close Grid
                        </button>
                    </div>

                    <div style={{ padding: '16px', background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82rem', color: '#e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '26px', height: '26px', background: 'rgba(255,255,255,0.15)', color: 'white', clipPath: hexClipPath, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>{counts.not_visited}</div>
                                <span>Not Visited</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '26px', height: '26px', background: '#ef4444', clipPath: hexClipPath, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>{counts.not_answered}</div>
                                <span>Not Answered</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '26px', height: '26px', background: '#10b981', clipPath: hexClipPath, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>{counts.answered}</div>
                                <span>Answered</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '26px', height: '26px', background: '#8b5cf6', borderRadius: '50%', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>{counts.marked}</div>
                                <span>Marked</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', gridColumn: '1 / span 2' }}>
                                <div style={{ width: '26px', height: '26px', background: '#8b5cf6', borderRadius: '50%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold' }}>
                                    {counts.answered_marked}
                                    <div style={{ position: 'absolute', bottom: '1px', right: '1px', width: '7px', height: '7px', background: '#10b981', borderRadius: '50%' }}></div>
                                </div>
                                <span>Answered &amp; Marked for Review</span>
                            </div>
                        </div>
                    </div>

                    <div style={{ padding: '12px 16px', background: 'rgba(0,0,0,0.35)', fontWeight: 'bold', color: 'white', fontSize: '0.9rem' }}>
                        Choose a Question
                    </div>

                    <div style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '10px', overflowY: 'auto', flex: 1, alignContent: 'flex-start' }}>
                        {exam.questions.map((_, idx) => {
                            const status = questionStatuses[idx];
                            let bg = 'rgba(255,255,255,0.12)';
                            let color = '#e2e8f0';
                            let shape = hexClipPath;
                            let radius = '0';
                            let hasDot = false;

                            if (status === 'not_answered') { bg = '#ef4444'; color = 'white'; }
                            else if (status === 'answered') { bg = '#10b981'; color = 'white'; }
                            else if (status === 'marked') { bg = '#8b5cf6'; color = 'white'; shape = 'none'; radius = '50%'; }
                            else if (status === 'answered_marked') { bg = '#8b5cf6'; color = 'white'; shape = 'none'; radius = '50%'; hasDot = true; }

                            return (
                                <div
                                    key={idx}
                                    onClick={() => jumpToQuestion(idx)}
                                    style={{
                                        width: '40px', height: '40px', background: bg, color: color,
                                        clipPath: shape, borderRadius: radius,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        cursor: 'pointer', fontWeight: 'bold', position: 'relative',
                                        outline: currentQuestionIndex === idx ? '2px solid #38bdf8' : 'none',
                                        outlineOffset: '2px'
                                    }}
                                >
                                    {idx + 1}
                                    {hasDot && <div style={{ position: 'absolute', bottom: '4px', right: '4px', width: '8px', height: '8px', background: '#10b981', borderRadius: '50%' }}></div>}
                                </div>
                            );
                        })}
                    </div>

                    {!isReviewMode ? (
                        <button style={ntaStyles.submitBtn} onClick={() => setShowSummaryModal(true)}>
                            Submit Exam
                        </button>
                    ) : (
                        <button style={{ ...ntaStyles.submitBtn, background: 'var(--secondary-gradient)' }} onClick={onFinish}>
                            Exit Review
                        </button>
                    )}
                </div>
            </div>

            {showSummaryModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
                    <div style={{ background: '#111827', border: '1px solid var(--border-glass)', width: '100%', maxWidth: '500px', borderRadius: '16px', overflow: 'hidden', color: 'white' }}>
                        <div style={{ background: 'rgba(99, 102, 241, 0.2)', color: 'white', padding: '16px 24px', fontSize: '1.2rem', fontWeight: 'bold', borderBottom: '1px solid var(--border-glass)' }}>
                            Exam Submission Summary
                        </div>
                        <div style={{ padding: '24px', maxHeight: '70vh', overflowY: 'auto' }}>
                            <p style={{ marginBottom: '20px', color: 'var(--text-muted)' }}>Please review your exam summary before final submission:</p>
                            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
                                <tbody>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px' }}>No. of Questions</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{exam.questions.length}</td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', color: '#10b981', fontWeight: 'bold' }}>Answered</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{counts.answered + counts.answered_marked}</td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', color: '#ef4444', fontWeight: 'bold' }}>Not Answered</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{counts.not_answered}</td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', color: '#a855f7', fontWeight: 'bold' }}>Marked for Review</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{counts.marked}</td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', color: '#a855f7', fontWeight: 'bold' }}>Answered &amp; Marked</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{counts.answered_marked}</td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', color: '#94a3b8', fontWeight: 'bold' }}>Not Visited</td>
                                        <td style={{ border: '1px solid rgba(255,255,255,0.12)', padding: '10px', fontWeight: 'bold' }}>{counts.not_visited}</td>
                                    </tr>
                                </tbody>
                            </table>
                            <p style={{ color: '#fca5a5', fontWeight: '600', margin: 0 }}>Are you sure you want to submit for final marking?</p>
                        </div>
                        <div style={{ padding: '16px 24px', background: 'rgba(0,0,0,0.35)', display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--border-glass)' }}>
                            <button onClick={() => setShowSummaryModal(false)} className="btn-secondary" style={{ padding: '10px 20px' }}>No, Go Back</button>
                            <button onClick={() => handleSubmitExam(false)} className="btn-primary" style={{ padding: '10px 20px', background: 'var(--success-color)' }}>Yes, Submit</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

window.ExamTaking = function(props) {
    if (!props.exam || !Array.isArray(props.exam.questions) || props.exam.questions.length === 0) {
        return (
            <div style={{ padding: '40px', textAlign: 'center', color: 'white', background: '#111827', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <i className="fas fa-exclamation-circle" style={{ fontSize: '4rem', color: '#ef4444', marginBottom: '20px' }}></i>
                <h2>Invalid Exam Configuration</h2>
                <p style={{ color: '#9ca3af', marginBottom: '20px', fontSize: '1.1rem' }}>This exam has no questions configured. The teacher must generate an answer key or add questions.</p>
                <button onClick={props.onFinish} className="btn-primary" style={{ padding: '12px 24px', fontSize: '1.1rem' }}>Go Back</button>
            </div>
        );
    }
    if (props.exam.fileUrl) {
        return <UploadedExamTaking {...props} />;
    }
    return <NTAExamTaking {...props} />;
};
