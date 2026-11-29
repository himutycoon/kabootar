import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { storeRefCode } from '../lib/referral';
import KabutarLoader from '../components/KabutarLoader';

// kabutar.in/r/KB-XXXXXX: save the code, then send the person to sign up (or to the Refer
// screen if they are already signed in).
export default function ReferralLink() {
  const { code } = useParams();
  const { user } = useAuth();

  useEffect(() => {
    if (!code) return;
    storeRefCode(code);
    if (!user) toast.success('Referral code saved. It will be used when you sign up.');
  }, [code, user]);

  if (!code) return <Navigate to="/" replace />;
  if (user) return <Navigate to="/refer" replace state={{ code: code.toUpperCase() }} />;
  return code ? <Navigate to="/login" replace state={{ from: '/app' }} /> : <KabutarLoader fullPage />;
}
