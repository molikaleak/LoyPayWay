"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiRequest, formatCurrency, formatDateTime, formatRevenueByCurrency } from "../lib/api";
import { useMerchantSession } from "./merchant-session";
import { TransactionDetailDrawer } from "./transaction-detail-drawer";
import { useVoiceAlerts } from "./voice-provider";

export function TransactionsDashboard() {
  const { error: sessionError, selectedMerchant } = useMerchantSession();
  const { announcePayment } = useVoiceAlerts();
  const seenStatusesRef = useRef(new Map());
  const initializedRef = useRef(false);
  const [data, setData] = useState({
    transactions: [],
    stats: {
      totalTransactions: 0,
      successfulTransactions: 0,
      pendingTransactions: 0,
      expiredTransactions: 0,
      totalRevenue: 0,
      revenueByCurrency: {},
    },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  useEffect(() => {
    seenStatusesRef.current = new Map();
    initializedRef.current = false;
  }, [selectedMerchant?.id]);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!selectedMerchant?.id) {
        setLoading(false);
        return;
      }

      try {
        setError("");
        const response = await apiRequest(`/api/qr/transactions?merchantId=${selectedMerchant.id}`);
        if (active) {
          const nextTransactions = response.transactions || [];
          if (initializedRef.current) {
            for (const tx of nextTransactions) {
              const prevStatus = seenStatusesRef.current.get(tx.id);
              if (tx.status === "SUCCESS" && prevStatus !== "SUCCESS") {
                void announcePayment({
                  transactionId: tx.id,
                  amount: tx.amount,
                  currency: tx.currency,
                });
              }
            }
          }
          for (const tx of nextTransactions) {
            seenStatusesRef.current.set(tx.id, tx.status);
          }
          initializedRef.current = true;
          setData(response);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    const interval = window.setInterval(load, 4000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [selectedMerchant?.id, announcePayment]);

  const revenueLines = formatRevenueByCurrency(data.stats.revenueByCurrency);

  return (
    <section className="stack-gap">
      <div className="hero hero-wide">
        <div className="hero-copy">
          <p className="eyebrow">Merchant Overview</p>
          <h2>Transactions</h2>
          <div className="hero-actions">
            <Link href="/generator" className="button button-primary">
              + Generate QR
            </Link>
            {!selectedMerchant ? (
              <Link href="/settings" className="button">
                Setup Merchant in Settings →
              </Link>
            ) : null}
          </div>
        </div>
        <div className="hero-card">
          <span className="muted">Total revenue</span>
          <strong>{revenueLines.length > 0 ? revenueLines.join(" / ") : formatCurrency(0)}</strong>
          <small className="muted">{selectedMerchant ? selectedMerchant.accountId : "No merchant configured"}</small>
        </div>
      </div>

      <div className="metrics">
        <article className="metric">
          <span className="muted">Total</span>
          <strong>{data.stats.totalTransactions}</strong>
        </article>
        <article className="metric">
          <span className="muted">Success</span>
          <strong className="metric-success">{data.stats.successfulTransactions}</strong>
        </article>
        <article className="metric">
          <span className="muted">Pending</span>
          <strong className="metric-pending">{data.stats.pendingTransactions}</strong>
        </article>
        <article className="metric">
          <span className="muted">Expired</span>
          <strong className="metric-expired">{data.stats.expiredTransactions}</strong>
        </article>
      </div>

      {sessionError ? <p className="notice notice-danger">{sessionError}</p> : null}
      {error ? <p className="notice notice-danger">{error}</p> : null}

      <section className="panel">
        <div className="panel-header">
          <h3>Latest transactions</h3>
          <span className="muted">
            {loading ? "Loading..." : `${data.transactions.length} transaction(s)`}
          </span>
        </div>
        <div className="table">
          <div className="table-row table-head">
            <span>Reference</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Created</span>
          </div>
          {data.transactions.map((transaction) => (
            <div className="table-row" key={transaction.id} onClick={() => setSelectedTransaction(transaction)}>
              <span title={transaction.externalRef || transaction.id} className="truncate">
                {transaction.externalRef || transaction.id.slice(0, 8)}
              </span>
              <strong>{formatCurrency(transaction.amount, transaction.currency)}</strong>
              <span className={`status ${transaction.status.toLowerCase()}`}>{transaction.status}</span>
              <span className="muted">{formatDateTime(transaction.createdAt)}</span>
            </div>
          ))}
          {!loading && data.transactions.length === 0 ? (
            <div className="empty-state">
              {selectedMerchant ? (
                <>
                  No transactions yet.{" "}
                  <Link href="/generator" className="text-link">
                    Generate a payment QR
                  </Link>{" "}
                  to get started.
                </>
              ) : (
                <>
                  No merchant configured yet.{" "}
                  <Link href="/settings" className="text-link">
                    Create your merchant in Settings
                  </Link>
                  .
                </>
              )}
            </div>
          ) : null}
        </div>
      </section>

      <TransactionDetailDrawer
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />
    </section>
  );
}
