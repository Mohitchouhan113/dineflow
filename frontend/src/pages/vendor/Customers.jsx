import React, { useState, useEffect, useCallback } from 'react';
import { Users, Repeat, IndianRupee, Search, MessageCircle, Loader2 } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import api from '../../api/axios';
import { buildOfferMessage, buildWhatsAppUrl } from '../../utils/whatsapp';
import { readAuth } from '../../utils/authStorage';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({ customers: 0, repeatGuests: 0, totalSpent: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const restaurantName =
    readAuth('vendor').user?.vendorRestaurantName || 'Our restaurant';

  const fetchCustomers = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/api/vendor/customers');
      setCustomers(res.data.customers || []);
      setStats(res.data.stats || { customers: 0, repeatGuests: 0, totalSpent: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load customers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const filtered = customers.filter((customer) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(customer.name || '').toLowerCase().includes(q) ||
      String(customer.phone || '').includes(q)
    );
  });

  const offerHref = (customer) =>
    buildWhatsAppUrl(
      customer.phone,
      buildOfferMessage({
        restaurantName,
        customerName: customer.name,
        offerText:
          'We miss you! Show this message on your next visit for a complimentary dessert. 🍰',
      })
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Customers</h1>
          <p className="text-sm text-text-secondary">
            Guests who ordered with a WhatsApp number — repeat visits, spend and one-tap offers.
          </p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or phone"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Total customers', value: stats.customers, icon: Users, tone: 'text-primary bg-primary-soft' },
          { label: 'Repeat guests', value: stats.repeatGuests, icon: Repeat, tone: 'text-success bg-success/10' },
          {
            label: 'Lifetime spend',
            value: `₹${Number(stats.totalSpent || 0).toLocaleString('en-IN')}`,
            icon: IndianRupee,
            tone: 'text-warning bg-warning-soft',
          },
        ].map((stat) => (
          <Card key={stat.label} className="border-border/40">
            <CardContent className="flex items-center gap-3 p-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-text-muted">{stat.label}</p>
                <p className="text-lg font-extrabold text-text-primary">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <Card className="border-border/40">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Loading customers…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted">
                <Users className="h-6 w-6 text-text-muted" />
              </div>
              <p className="text-sm font-medium text-text-secondary">
                {customers.length === 0 ? 'No customers captured yet' : 'No customers match your search'}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Guests who enter their WhatsApp number at checkout appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/40 text-left text-[11px] uppercase tracking-wider text-text-muted">
                    <th className="px-5 py-3 font-semibold">Guest</th>
                    <th className="px-4 py-3 font-semibold">WhatsApp</th>
                    <th className="px-4 py-3 font-semibold">Visits</th>
                    <th className="px-4 py-3 font-semibold">Total spend</th>
                    <th className="px-4 py-3 font-semibold">Last visit</th>
                    <th className="px-5 py-3 font-semibold">Offer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {filtered.map((customer) => {
                    const href = offerHref(customer);
                    return (
                      <tr key={customer._id} className="transition-colors hover:bg-surface-muted">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-text-primary">
                            {customer.name || 'Guest'}
                          </p>
                          {customer.totalOrders > 1 && (
                            <span className="mt-0.5 inline-block rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold uppercase text-success">
                              Repeat
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-text-secondary">+91 {customer.phone}</td>
                        <td className="px-4 py-3 font-semibold text-text-primary">
                          {customer.totalOrders}
                        </td>
                        <td className="px-4 py-3 font-semibold text-primary">
                          ₹{Number(customer.totalSpent || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-text-secondary">
                          {formatDate(customer.lastVisit)}
                        </td>
                        <td className="px-5 py-3">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Send Offer on WhatsApp
                            </a>
                          ) : (
                            <span className="text-xs text-text-muted">No number</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-[11px] text-text-muted">
        Showing {filtered.length} of {customers.length} guests.
      </p>
    </div>
  );
}
