import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createFlowId } from './createFlowId';
import { experienceFlowPath, serviceFlowPath } from './flowRoutes';

type FlowKind = 'experience' | 'service';

export function BecomeHostFlowRedirect({ kind }: { kind: FlowKind }) {
  const navigate = useNavigate();

  useEffect(() => {
    const id = createFlowId();
    navigate(kind === 'experience' ? experienceFlowPath(id, 'category') : serviceFlowPath(id, 'category'), {
      replace: true,
    });
  }, [kind, navigate]);

  return null;
}
