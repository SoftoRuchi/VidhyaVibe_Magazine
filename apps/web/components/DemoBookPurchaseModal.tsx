'use client';

import { Modal } from 'antd';
import { useRouter } from 'next/navigation';

export default function DemoBookPurchaseModal({
  open,
  onClose,
  purchasePath,
}: {
  open: boolean;
  onClose: () => void;
  purchasePath: string;
}) {
  const router = useRouter();

  return (
    <Modal
      open={open}
      title="Unlock the full book"
      okText="Create an account"
      cancelText="Keep browsing"
      onCancel={onClose}
      onOk={() => router.push('/signup?redirect=' + encodeURIComponent(purchasePath))}
    >
      <p>
        Create a personal account to purchase this book and unlock every chapter. You can keep
        exploring the free preview with your demo account.
      </p>
    </Modal>
  );
}
