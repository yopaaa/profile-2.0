import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

export async function middleware(req) {
  const token = req.cookies.get('token')?.value;
  const secret = process.env.JWT_SECRET?.trim();

  if (!token || !secret) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      { algorithms: ['HS256'] }
    );

    if (req.nextUrl.pathname.startsWith('/admin') && payload.role !== 'admin') {
      return NextResponse.redirect(new URL('/login', req.url));
    }

    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (envEmail && String(payload.email || '').toLowerCase() !== envEmail) {
      const response = NextResponse.redirect(new URL('/login', req.url));
      response.cookies.delete('token');
      response.cookies.delete('userInfo');
      return response;
    }

    return NextResponse.next();
  } catch {
    const response = NextResponse.redirect(new URL('/login', req.url));
    response.cookies.delete('token');
    response.cookies.delete('userInfo');
    return response;
  }
}

export const config = {
  matcher: ['/admin/:path*'],
};
