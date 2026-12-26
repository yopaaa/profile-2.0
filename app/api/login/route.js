import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminEnvAccount, signAdminToken } from '@/utils/auth';

export async function POST(request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { message: 'Email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const user = getAdminEnvAccount();
    if (!user) {
      return NextResponse.json(
        {
          message:
            'Kredensial admin belum dikonfigurasi. Set ADMIN_EMAIL dan ADMIN_PASSWORD_HASH di environment variables.',
        },
        { status: 500 }
      );
    }

    if (user.email.toLowerCase() !== email.trim().toLowerCase()) {
      return NextResponse.json(
        { message: 'Email atau password salah.' },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { message: 'Email atau password salah.' },
        { status: 401 }
      );
    }

    const token = await signAdminToken(user);

    const response = NextResponse.json(
      {
        message: 'Login berhasil!',
        payload: {
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { status: 200 }
    );

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    response.cookies.set(
      'userInfo',
      JSON.stringify({
        email: user.email,
        nama: user.name,
        role: user.role,
      }),
      {
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      }
    );

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { message: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
