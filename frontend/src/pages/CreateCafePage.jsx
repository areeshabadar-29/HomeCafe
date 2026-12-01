import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import CafeForm from '../components/cafe/CafeForm.jsx';
import useCafe from '../hooks/useCafe';

function CreateCafePage() {
  const { createCafe, hasCafe, loading } = useCafe();
  const navigate = useNavigate();

  // One café per account — send existing owners to their dashboard rather
  // than letting them submit a form that the API will reject.
  useEffect(() => {
    if (!loading && hasCafe) {
      navigate('/cafe/dashboard', { replace: true });
    }
  }, [hasCafe, loading, navigate]);

  async function handleSubmit(fields) {
    await createCafe(fields);
    navigate('/cafe/dashboard', { replace: true });
  }

  return (
    <div className="container" style={{ maxWidth: 560, paddingTop: '2rem' }}>
      <h1>Open your café</h1>
      <p style={{ color: '#6b7280' }}>
        This uses your existing account — you stay signed in as the same person, and can keep
        ordering as a customer.
      </p>
      <CafeForm onSubmit={handleSubmit} submitLabel="Create café" />
    </div>
  );
}

export default CreateCafePage;
