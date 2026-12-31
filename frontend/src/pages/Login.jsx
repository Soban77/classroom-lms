import { useEffect, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { FiShield, FiArrowLeft, FiRefreshCw, FiGrid } from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import toast from 'react-hot-toast';

export default function Login() {
    const navigate = useNavigate();
    const {
        user,
        otpChallenge,
        loading,
        loginWithGoogleToken,
        verifyOtp,
        resendOtp,
        clearOtpChallenge,
    } = useAuthStore();

    const [authError, setAuthError] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [resendLeft, setResendLeft] = useState(0);

    useEffect(() => {
        if (user) {
            navigate('/dashboard', { replace: true });
        }
    }, [user, navigate]);

    useEffect(() => {
        if (!otpChallenge) {
            setSecondsLeft(0);
            setResendLeft(0);
            setOtpCode('');
            return;
        }

        const updateTimers = () => {
            const elapsed = Math.floor((Date.now() - (otpChallenge.issuedAt || Date.now())) / 1000);
            setSecondsLeft(Math.max(0, (otpChallenge.expiresIn || 300) - elapsed));
            setResendLeft(Math.max(0, (otpChallenge.resendAfter || 60) - elapsed));
        };

        updateTimers();
        const timer = window.setInterval(updateTimers, 1000);
        return () => window.clearInterval(timer);
    }, [otpChallenge]);

    const formatTimer = (secs) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    };

    const handleSuccess = async (credentialResponse) => {
        setAuthError('');

        if (!credentialResponse?.credential) {
            const message = 'Google did not return an ID token. Please try signing in again.';
            setAuthError(message);
            toast.error(message);
            return;
        }

        try {
            const result = await loginWithGoogleToken(credentialResponse.credential);
            if (result.requiresOtp) {
                toast.success(`Verification code sent to ${result.otpChallenge.maskedEmail}`);
                return;
            }
            toast.success('Login successful!');
            navigate('/dashboard', { replace: true });
        } catch (err) {
            const message = err.message || 'Failed to authenticate with server';
            setAuthError(message);
            toast.error(message);
        }
    };

    const handleError = () => {
        const message =
            'Google Sign-In failed before reaching the server. Check that your browser origin is allowed for the configured Google Client ID (see console for GSI_LOGGER details) and try again.';
        setAuthError(message);
        toast.error('Google Sign-In failed. Please try again.');
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setAuthError('');

        const cleaned = otpCode.replace(/\D/g, '').slice(0, 6);
        if (cleaned.length !== 6) {
            setAuthError('Enter all 6 digits from your verification email.');
            return;
        }

        try {
            await verifyOtp(cleaned);
            toast.success('Verified! Welcome back.');
            navigate('/dashboard', { replace: true });
        } catch (err) {
            const message = err.message || 'Invalid verification code';
            setAuthError(message);
            toast.error(message);
        }
    };

    const handleResendOtp = async () => {
        setAuthError('');
        try {
            const next = await resendOtp();
            setOtpCode('');
            toast.success(`New code sent to ${next.maskedEmail}`);
        } catch (err) {
            const message = err.message || 'Could not resend verification code';
            setAuthError(message);
            toast.error(message);
        }
    };

    const handleBackToSignIn = () => {
        setAuthError('');
        setOtpCode('');
        clearOtpChallenge();
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-emerald-50 px-4 py-10">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8 max-w-md w-full">
                {/* Brand Header */}
                <div className="text-center mb-8">
                    <div className="mx-auto mb-3 h-12 w-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                        <FiGrid className="h-6 w-6" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900">Classroom</h1>
                    <p className="text-sm text-gray-600 mt-1">
                        {otpChallenge
                            ? 'Two-step email verification'
                            : 'Sign in with your Google account'}
                    </p>
                </div>

                {authError && (
                    <div
                        role="alert"
                        className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                        {authError}
                    </div>
                )}

                {otpChallenge ? (
                    <form onSubmit={handleVerifyOtp} className="space-y-5">
                        <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 flex items-start gap-3">
                            <FiShield className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-900">
                                <p className="font-medium">Check your email</p>
                                <p className="text-blue-700 mt-0.5">
                                    We sent a 6-digit code to <strong>{otpChallenge.maskedEmail}</strong>.
                                </p>
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="otp-code"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                6-digit verification code
                            </label>
                            <input
                                id="otp-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                autoFocus
                                maxLength={6}
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                            <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                                <span>
                                    {secondsLeft > 0
                                        ? `Code expires in ${formatTimer(secondsLeft)}`
                                        : 'Code expired — request a new one'}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    disabled={loading || resendLeft > 0}
                                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline disabled:text-gray-400 disabled:no-underline"
                                >
                                    <FiRefreshCw className="h-3 w-3" />
                                    {resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend code'}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || otpCode.length !== 6 || secondsLeft === 0}
                            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition"
                        >
                            {loading ? 'Verifying...' : 'Verify and continue'}
                        </button>

                        <button
                            type="button"
                            onClick={handleBackToSignIn}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                        >
                            <FiArrowLeft className="h-4 w-4" />
                            Back to sign in
                        </button>
                    </form>
                ) : (
                    <>
                        <div className="flex flex-col items-center justify-center mb-8 gap-3">
                            <div className={loading ? 'pointer-events-none opacity-60' : ''}>
                                <GoogleLogin
                                    onSuccess={handleSuccess}
                                    onError={handleError}
                                    theme="outline"
                                    size="large"
                                    width="300px"
                                    useOneTap={false}
                                />
                            </div>
                            {loading && (
                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                                    <span>Verifying your Google account...</span>
                                </div>
                            )}
                        </div>

                        <div className="relative mb-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase tracking-wider">
                                <span className="px-2 bg-white text-gray-400">Features</span>
                            </div>
                        </div>

                        <div className="space-y-3 text-sm text-gray-600">
                            {[
                                'Create and join classes with class codes',
                                'Stream announcements, posts, and class replies',
                                'Track assignments, turn-ins, and grades',
                            ].map((feat) => (
                                <div key={feat} className="flex items-center gap-2.5">
                                    <svg className="h-5 w-5 text-emerald-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                        <path
                                            fillRule="evenodd"
                                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                            clipRule="evenodd"
                                        />
                                    </svg>
                                    <span>{feat}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
