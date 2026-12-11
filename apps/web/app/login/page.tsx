'use client';

import { UserOutlined, LockOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { Card, Form, Input, Button, message } from 'antd';
import axios from 'axios';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React from 'react';
import brandLogo from '../../components/images/logonew.png';
import { clearViewingContext } from '../../lib/viewingContext';

export default function LoginPage() {
  const [loading, setLoading] = React.useState(false);
  const searchParams = useSearchParams();
  const redirectParam = searchParams?.get('redirect');
  const redirect =
    redirectParam?.startsWith('/') && !/^\/[/\\]/.test(redirectParam) ? redirectParam : null;
  const signupHref = redirect ? `/signup?redirect=${encodeURIComponent(redirect)}` : '/signup';

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const res = await axios.post('/api/auth/login', values, { withCredentials: true });

      if (res.data.access_token) {
        localStorage.setItem('access_token', res.data.access_token);
        clearViewingContext();
        message.success('Logged in successfully');
        if (res.data.user?.isDemo) {
          sessionStorage.removeItem('show_post_login_setup');
          window.location.href = '/books';
          return;
        }
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('show_post_login_setup', '1');
        }

        if (redirect) {
          window.location.href = redirect;
        } else {
          window.location.href = '/';
        }
      } else {
        message.error('Login failed. Invalid response from server.');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      if (!error.response) {
        message.error('Cannot reach server. Ensure the backend is running on port 2034.');
        return;
      }
      const data = error.response?.data;
      const errCode = typeof data?.error === 'string' ? data.error : data?.error?.code;
      let errMsg = 'Login failed. Please try again.';
      if (errCode === 'invalid_credentials') {
        errMsg = 'Invalid login name, email, or password.';
      } else if (errCode === 'login_failed' && data?.details) {
        errMsg = data.details;
      } else if (data?.details) {
        errMsg = data.details;
      } else if (typeof data?.error === 'object' && data?.error?.message) {
        errMsg = data.error.message;
      } else if (data?.message) {
        errMsg = data.message;
      } else if (errCode) {
        errMsg = String(errCode);
      }
      message.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      style={{
        minHeight: '80vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1.25rem 0 2.25rem',
      }}
    >
      <div className="container" style={{ maxWidth: 920 }}>
        <div style={{ marginBottom: 14 }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#5c4a3a',
              fontSize: 14,
              fontWeight: 600,
              textDecoration: 'none',
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: 'rgba(255, 255, 255, 0.75)',
              border: '1px solid rgba(61, 41, 20, 0.16)',
            }}
          >
            <ArrowLeftOutlined /> Back to homepage
          </Link>
        </div>
        <Card
          style={{
            borderRadius: 22,
            backgroundColor: 'rgba(255, 255, 255, 0.78)',
            border: '1px solid rgba(61,41,20,0.18)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.16)',
          }}
          className="vv-auth-card"
          bodyStyle={{ padding: '1.6rem 1.75rem' }}
        >
          <div className="vv-auth-grid">
            <div className="vv-auth-illustration">
              <Image
                src={brandLogo}
                alt="VidhyaVibe"
                width={480}
                height={480}
                priority
                style={{ width: '100%', maxWidth: 280, height: 'auto', objectFit: 'contain' }}
              />
            </div>

            {/* Right: form */}
            <div>
              <div style={{ marginBottom: '1.1rem' }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: '2.05rem',
                    fontWeight: 800,
                    color: '#3d2914',
                    fontFamily: 'Georgia, serif',
                    letterSpacing: '0.2px',
                  }}
                  className="vv-auth-title"
                >
                  Welcome Back
                </h1>
                <div
                  style={{
                    width: 180,
                    height: 3,
                    backgroundColor: '#3d2914',
                    borderRadius: 999,
                    marginTop: 8,
                    opacity: 0.95,
                  }}
                  className="vv-auth-underline"
                />
                <p style={{ margin: '0.6rem 0 0', color: '#5c4a3a', fontSize: 13 }}>
                  Sign in to open Higher Education or Fun Learning.
                </p>
              </div>

              <Form
                name="login"
                initialValues={{ remember: true }}
                onFinish={onFinish}
                layout="vertical"
                size="large"
              >
                <Form.Item
                  name="email"
                  rules={[{ required: true, message: 'Enter your email or demo login name.' }]}
                >
                  <Input prefix={<UserOutlined />} placeholder="Email or demo login name" />
                </Form.Item>

                <Form.Item
                  name="password"
                  label="Password / OTP"
                  rules={[{ required: true, message: 'Please enter your password or OTP!' }]}
                >
                  <Input.Password prefix={<LockOutlined />} placeholder="Password / OTP" />
                </Form.Item>

                <div style={{ textAlign: 'right', marginTop: -8, marginBottom: 16 }}>
                  <Link
                    href="/forgot-password"
                    style={{ color: 'var(--secondary-color)', fontWeight: 600, fontSize: 13 }}
                  >
                    Forgot password?
                  </Link>
                </div>

                <Form.Item>
                  <Button
                    type="default"
                    htmlType="submit"
                    loading={loading}
                    block
                    style={{
                      height: '45px',
                      fontSize: '1rem',
                      fontWeight: 600,
                      borderRadius: 10,
                      background: 'var(--btn-view-green, #2d7a3e)',
                      borderColor: 'var(--btn-view-green, #2d7a3e)',
                      color: '#fff',
                    }}
                  >
                    Log In
                  </Button>
                </Form.Item>
              </Form>

              <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                Don't have an account?{' '}
                <Link
                  href={signupHref}
                  style={{ color: 'var(--secondary-color)', fontWeight: 600 }}
                >
                  Sign up now
                </Link>
              </div>

              <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
                <Link
                  href="/"
                  style={{
                    color: '#7a6550',
                    fontSize: 13,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    textDecoration: 'none',
                  }}
                >
                  <ArrowLeftOutlined style={{ fontSize: 11 }} /> Return to homepage
                </Link>
              </div>
            </div>
          </div>

          <div className="vv-login-audiences" role="region" aria-label="Who VidhyaVibe is for">
            <p className="vv-login-audiences-lead">
              VidhyaVibe is designed for both <strong>Fun Learning</strong> and{' '}
              <strong>Higher Education</strong>. Use this same login for either audience.
            </p>
            <div className="vv-login-audience-grid">
              <div className="vv-login-audience is-he">
                <span className="vv-login-audience-kicker">Higher Education</span>
                <strong>University textbooks</strong>
                <span>Programmes, semester books, notes, and practice for college students.</span>
              </div>
              <div className="vv-login-audience is-fun">
                <span className="vv-login-audience-kicker">Fun Learning</span>
                <strong>Magazines and stories</strong>
                <span>Reading, quizzes, and activities for younger readers and families.</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
