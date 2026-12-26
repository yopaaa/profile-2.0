import { NextResponse } from 'next/server';
import { authenticateAdmin, getAdminEnvAccount } from '@/utils/auth';

export async function GET(request) {
  const authUser = await authenticateAdmin(request);
  if (!authUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const envAccount = getAdminEnvAccount();
  return NextResponse.json({
    account: {
      email: envAccount?.email || authUser.email,
      name: envAccount?.name || authUser.name || 'Admin',
      role: envAccount?.role || authUser.role || 'admin',
      managedByEnv: true,
    },
  });
}

export async function POST(request) {
  const authUser = await authenticateAdmin(request);
  if (!authUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json(
    {
      message:
        'Akun admin sekarang dikelola melalui environment variables (ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD_HASH). Silakan ubah di file .env atau dashboard hosting lalu restart aplikasi.',
    },
    { status: 400 }
  );
}
