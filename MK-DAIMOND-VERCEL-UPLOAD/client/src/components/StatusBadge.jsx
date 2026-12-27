import React from 'react';

export function StatusBadge({ status }) {
  if (status === 'with_karigar') {
    return <span className="badge badge-karigar">With Karigar</span>;
  }
  if (status === 'completed') {
    return <span className="badge badge-completed">Jama Completed</span>;
  }
  if (status === 'damaged') {
    return <span className="badge badge-damaged">Damaged / Hold</span>;
  }
  if (status === 'rejected') {
    return <span className="badge badge-rejected">Rejected</span>;
  }
  return <span className="badge badge-stock">In Stock</span>;
}

export function TxTypeBadge({ type }) {
  if (type === 'jama') {
    return <span className="badge badge-jama">RETURN JAMA</span>;
  }
  return <span className="badge badge-issue">ISSUE (Given)</span>;
}

export function ConditionBadge({ condition }) {
  const c = String(condition || 'ok').toLowerCase();
  if (c === 'rework') return <span className="badge badge-karigar">Rework</span>;
  if (c === 'damaged') return <span className="badge badge-damaged">Damaged</span>;
  if (c === 'rejected') return <span className="badge badge-rejected">Rejected</span>;
  return <span className="badge badge-completed">OK / Good</span>;
}
