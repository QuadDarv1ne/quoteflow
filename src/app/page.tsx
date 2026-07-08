'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from 'next-themes';
import { io, Socket } from 'socket.io-client';
import { useAppStore, type Quote as QuoteType, type Favorite, type BotMessage } from '@/store/app';
import { useToast } from '@/hooks/use-toast';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sparkles, Sun, Moon, Heart, Send, BookOpen, MessageCircle,
  Star, Brain, Flame, Globe, TrendingUp, Atom, HeartHandshake,
  Bot, ExternalLink, Download, Clock, Bell, Settings,
  Loader2, X, Check, Palette, LogIn, LogOut, UserPlus,
  KeyRound, RefreshCw, Shuffle, Layers, ChevronDown, Calendar,
  User, Mail, Lock, Eye, EyeOff, AlertCircle, Quote, Search,
} from 'lucide-react';

/* ═══════════════════════════════════════════
   ICON MAP
   ═══════════════════════════════════════════ */
const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Brain, Flame, Sun, Globe, Heart, TrendingUp, Atom, HeartHandshake,
};

const DAY_LABELS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

/* ═══════════════════════════════════════════
   QUOTE CARD
   ═══════════════════════════════════════════ */
function QuoteCard({ quote, isFavorite, onToggleFavorite, compact }: {
  quote: QuoteType; isFavorite: boolean; onToggleFavorite: () => void; compact?: boolean;
}) {
  const catColor = quote.category?.color || '#D97706';
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Card className="border-border/60 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group">
        <CardContent className={compact ? 'p-4' : 'p-5 sm:p-6'}>
          <div className="flex items-start justify-between gap-3 mb-2">
            <Badge variant="secondary" className="text-xs font-medium" style={{
              backgroundColor: catColor + '15', color: catColor, borderColor: catColor + '30',
            }}>
              {quote.category?.name}
            </Badge>
            <motion.button whileTap={{ scale: 0.8 }} onClick={onToggleFavorite}
              className="shrink-0 p-1.5 rounded-full hover:bg-accent transition-colors"
              aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}>
              <Heart className={`w-4 h-4 transition-colors ${isFavorite ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`} />
            </motion.button>
          </div>
          <blockquote className={`${compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'} leading-relaxed font-medium mb-3`}>
            &laquo;{quote.text}&raquo;
          </blockquote>
          <p className="text-sm text-muted-foreground font-medium">&mdash; {quote.author}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════
   AUTH DIALOGS
   ═══════════════════════════════════════════ */
function AuthDialogs() {
  const { showAuthDialog, setShowAuthDialog, setUser, user } = useAppStore();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'reset'>('request');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const close = () => { setShowAuthDialog(null); setError(''); setEmail(''); setPassword(''); setName(''); setResetStep('request'); setResetToken(''); setNewPassword(''); };

  const handleRegister = async () => {
    setLoading(true); setError('');
    const res = await fetch('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error); return; }
    setUser(data); close();
    toast({ title: 'Аккаунт создан', description: `Добро пожаловать, ${data.name || data.email}!` });
  };

  const handleLogin = async () => {
    setLoading(true); setError('');
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error); return; }
    setUser(data); close();
    toast({ title: 'Вход выполнен', description: `С возвращением, ${data.name || data.email}!` });
  };

  const handleRecoverRequest = async () => {
    setLoading(true); setError('');
    const res = await fetch('/api/auth/recover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setLoading(false);
    if (data.token) { setResetToken(data.token); setResetStep('reset'); toast({ title: 'Токен получен', description: 'Используйте его для установки нового пароля' }); }
    else if (data.message) { toast({ title: 'Проверьте email', description: data.message }); }
    else setError(data.error || 'Ошибка');
  };

  const handleRecoverReset = async () => {
    setLoading(true); setError('');
    const res = await fetch('/api/auth/recover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok && data.error) { setError(data.error); return; }
    setShowAuthDialog('login'); setResetStep('request'); setResetToken(''); setNewPassword('');
    toast({ title: 'Пароль изменён', description: 'Теперь можно войти с новым паролем' });
  };

  return (
    <>
      {/* LOGIN */}
      <Dialog open={showAuthDialog === 'login'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><LogIn className="w-5 h-5 text-primary" /> Вход</DialogTitle>
            <DialogDescription>Войдите в аккаунт для синхронизации избранного и настроек</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            {error && <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 rounded-lg px-3 py-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
            <div className="space-y-2"><Label>Email</Label>
              <Input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label>Пароль</Label>
              <div className="relative"><Input type={showPw ? 'text' : 'password'} placeholder="Минимум 6 символов" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></div>
            <Button onClick={handleLogin} disabled={loading || !email || !password} className="w-full">{loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Войти</Button>
            <p className="text-center text-sm text-muted-foreground">
              Нет аккаунта? <button onClick={() => setShowAuthDialog('register')} className="text-primary hover:underline font-medium">Зарегистрироваться</button>
            </p>
            <p className="text-center text-sm text-muted-foreground">
              Забыли пароль? <button onClick={() => setShowAuthDialog('recover')} className="text-primary hover:underline font-medium">Восстановить</button>
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* REGISTER */}
      <Dialog open={showAuthDialog === 'register'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="w-5 h-5 text-primary" /> Регистрация</DialogTitle>
            <DialogDescription>Создайте аккаунт для сохранения настроек и избранного</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            {error && <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 rounded-lg px-3 py-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
            <div className="space-y-2"><Label>Имя (необязательно)</Label><Input placeholder="Ваше имя" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-2"><Label>Email</Label><Input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label>Пароль</Label>
              <div className="relative"><Input type={showPw ? 'text' : 'password'} placeholder="Минимум 6 символов" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleRegister()} />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></div>
            <Button onClick={handleRegister} disabled={loading || !email || password.length < 6} className="w-full">{loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Создать аккаунт</Button>
            <p className="text-center text-sm text-muted-foreground">
              Уже есть аккаунт? <button onClick={() => setShowAuthDialog('login')} className="text-primary hover:underline font-medium">Войти</button>
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* RECOVER */}
      <Dialog open={showAuthDialog === 'recover'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-primary" /> Восстановление пароля</DialogTitle>
            <DialogDescription>{resetStep === 'request' ? 'Введите email для получения токена сброса' : 'Установите новый пароль'}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            {error && <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 rounded-lg px-3 py-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
            {resetStep === 'request' ? (
              <>
                <div className="space-y-2"><Label>Email</Label><Input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <Button onClick={handleRecoverRequest} disabled={loading || !email} className="w-full">{loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Получить токен</Button>
              </>
            ) : (
              <>
                <div className="space-y-2"><Label>Токен сброса</Label><Input value={resetToken} readOnly className="bg-muted" /></div>
                <div className="space-y-2"><Label>Новый пароль</Label>
                  <div className="relative"><Input type={showPw ? 'text' : 'password'} placeholder="Минимум 6 символов" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleRecoverReset()} />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></div>
                <Button onClick={handleRecoverReset} disabled={loading || newPassword.length < 6} className="w-full">{loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Сменить пароль</Button>
              </>
            )}
            <p className="text-center text-sm text-muted-foreground">
              <button onClick={() => setShowAuthDialog('login')} className="text-primary hover:underline font-medium">Вернуться к входу</button>
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ═══════════════════════════════════════════
   SUBSCRIPTION SETTINGS PANEL
   ═══════════════════════════════════════════ */
function SettingsPanel() {
  const { user, subscription, setSubscription, categories } = useAppStore();
  const { toast } = useToast();
  const [frequency, setFrequency] = useState(subscription?.frequency || 'daily');
  const [timeHour, setTimeHour] = useState(subscription?.timeHour ?? 9);
  const [timeMinute, setTimeMinute] = useState(subscription?.timeMinute ?? 0);
  const [enabledDays, setEnabledDays] = useState<number[]>(
    subscription?.enabledDays || [1, 2, 3, 4, 5, 6, 0]
  );
  const [selectedCats, setSelectedCats] = useState<string[]>(
    subscription?.selectedCats || ['all']
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Apply frequency presets
  const applyFrequency = (f: string) => {
    setFrequency(f);
    if (f === 'daily') setEnabledDays([0, 1, 2, 3, 4, 5, 6]);
    else if (f === 'weekdays') setEnabledDays([1, 2, 3, 4, 5]);
    else if (f === 'weekly') setEnabledDays([1]); // Monday
  };

  const toggleDay = (day: number) => {
    setEnabledDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
    if (frequency !== 'custom') setFrequency('custom');
  };

  const toggleCat = (slug: string) => {
    if (slug === 'all') { setSelectedCats(['all']); return; }
    setSelectedCats((prev) => {
      const next = prev.filter((c) => c !== 'all');
      return next.includes(slug) ? next.filter((c) => c !== slug) : [...next, slug];
    });
  };

  const save = async () => {
    if (!user) return;
    setSaving(true); setSaved(false);
    const res = await fetch('/api/subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id, frequency, timeHour, timeMinute,
        enabledDays: enabledDays.join(','), selectedCats: selectedCats.join(','),
      }),
    });
    const data = await res.json();
    setSubscription({ ...data, enabledDays, selectedCats, frequency });
    setSaving(false); setSaved(true);
    toast({ title: 'Настройки сохранены', description: `Расписание обновлено: ${frequency === 'daily' ? 'каждый день' : frequency === 'weekdays' ? 'будни' : frequency === 'weekly' ? 'раз в неделю' : 'выбранные дни'}` });
    setTimeout(() => setSaved(false), 2000);
  };

  if (!user) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-8 text-center">
          <Lock className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
          <p className="font-semibold mb-1">Войдите для настройки</p>
          <p className="text-sm text-muted-foreground mb-4">Авторизация нужна для сохранения расписания цитат</p>
          <Button onClick={() => useAppStore.getState().setShowAuthDialog('login')} className="gap-2">
            <LogIn className="w-4 h-4" /> Войти
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5 space-y-5">
          <h3 className="font-semibold flex items-center gap-2"><Calendar className="w-4 h-4 text-primary" /> Расписание получения</h3>

          {/* Frequency */}
          <div className="space-y-2">
            <Label className="text-sm">Частота</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { val: 'daily', label: 'Каждый день' },
                { val: 'weekdays', label: 'Будни' },
                { val: 'weekly', label: 'Раз в неделю' },
                { val: 'custom', label: 'Выбрать дни' },
              ].map((f) => (
                <button key={f.val} onClick={() => applyFrequency(f.val)}
                  className={`p-2.5 rounded-lg border-2 text-xs font-medium transition-all text-center ${
                    frequency === f.val ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:border-primary/40'
                  }`}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Days of week */}
          <div className="space-y-2">
            <Label className="text-sm">Дни недели</Label>
            <div className="flex gap-1.5">
              {DAY_LABELS.map((label, i) => (
                <button key={i} onClick={() => toggleDay(i)}
                  className={`w-10 h-10 rounded-lg text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 ${
                    enabledDays.includes(i)
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            {frequency === 'custom' && enabledDays.length === 0 && (
              <p className="text-xs text-destructive">Выберите хотя бы один день</p>
            )}
          </div>

          {/* Time */}
          <div className="space-y-2">
            <Label className="text-sm">Время получения</Label>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <Input type="number" min={0} max={23} value={timeHour}
                  onChange={(e) => setTimeHour(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
                  className="w-16 text-center" />
                <span className="text-sm font-medium">:</span>
                <Input type="number" min={0} max={59} value={timeMinute}
                  onChange={(e) => setTimeMinute(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                  className="w-16 text-center" />
              </div>
              <div className="flex gap-1.5">
                {['07:00', '09:00', '12:00', '18:00', '21:00'].map((t) => {
                  const [h, m] = t.split(':').map(Number);
                  return (
                    <button key={t} onClick={() => { setTimeHour(h); setTimeMinute(m); }}
                      className="px-2 py-1 rounded text-xs bg-muted hover:bg-accent transition-colors">
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Category filter */}
          <div className="space-y-2">
            <Label className="text-sm">Тематические категории</Label>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => toggleCat('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  selectedCats.includes('all') ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'
                }`}>
                Все темы
              </button>
              {categories.map((cat) => (
                <button key={cat.slug} onClick={() => toggleCat(cat.slug)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    selectedCats.includes(cat.slug)
                      ? 'text-white'
                      : 'bg-muted hover:bg-accent text-foreground'
                  }`}
                  style={selectedCats.includes(cat.slug) ? { backgroundColor: cat.color } : {}}>
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Save button */}
          <Button onClick={save} disabled={saving || enabledDays.length === 0} className="w-full gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            {saved ? 'Сохранено!' : 'Сохранить настройки'}
          </Button>
        </CardContent>
      </Card>

      {/* Summary */}
      <Card className="bg-muted/30">
        <CardContent className="p-5">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Eye className="w-4 h-4 text-primary" /> Текущие настройки</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-muted-foreground">Частота:</span> <span className="font-medium">{frequency === 'daily' ? 'Каждый день' : frequency === 'weekdays' ? 'Будни' : frequency === 'weekly' ? 'Раз в неделю' : `Выбранные дни`}</span></div>
            <div><span className="text-muted-foreground">Время:</span> <span className="font-medium">{String(timeHour).padStart(2, '0')}:{String(timeMinute).padStart(2, '0')}</span></div>
            <div className="col-span-2"><span className="text-muted-foreground">Дни:</span> <span className="font-medium">{enabledDays.length === 7 ? 'Каждый день' : [...enabledDays].sort().map((d) => DAY_LABELS[d]).join(', ')}</span></div>
            <div className="col-span-2"><span className="text-muted-foreground">Темы:</span> <span className="font-medium">{selectedCats.includes('all') ? 'Все темы' : selectedCats.map((s) => categories.find((c) => c.slug === s)?.name).join(', ')}</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════
   BOT CHAT
   ═══════════════════════════════════════════ */
function BotChat() {
  const [input, setInput] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { botMessages, botTyping, addBotMessage, setBotTyping } = useAppStore();

  useEffect(() => {
    const botUrl = typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:3002`
      : 'http://localhost:3002';
    const socket = io(botUrl, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('bot:message', (msg: BotMessage) => addBotMessage(msg));
    socket.on('bot:typing', (data: { isTyping: boolean }) => setBotTyping(data.isTyping));
    socket.on('connect_error', () => {
      console.warn('[BotChat] Could not connect to bot service on port 3002');
    });
    return () => { socket.disconnect(); };
  }, [addBotMessage, setBotTyping]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [botMessages, botTyping]);

  const send = useCallback(() => {
    if (!input.trim() || !socketRef.current) return;
    socketRef.current.emit('user:message', { text: input.trim() });
    setInput('');
  }, [input]);

  const quickActions = [
    { label: 'Цитата дня', icon: Sparkles },
    { label: 'Случайная цитата', icon: BookOpen },
    { label: '5 цитат', icon: Layers },
    { label: 'Категории', icon: Palette },
  ];

  return (
    <div className="flex flex-col h-[480px] sm:h-[540px] rounded-xl border border-border overflow-hidden bg-card">
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/30">
        <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center"><Bot className="w-5 h-5 text-primary-foreground" /></div>
        <div><p className="font-semibold text-sm">QuoteFlow Bot</p><p className="text-xs text-emerald-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />Онлайн</p></div>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {botMessages.length === 0 && <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Подключение к боту...</div>}
        {botMessages.map((msg) => (
          <motion.div key={msg.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${msg.type === 'system' ? 'justify-center' : 'justify-start'}`}>
            {msg.type === 'system' ? (
              <span className="text-xs text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">{msg.text}</span>
            ) : (
              <div className="chat-bubble-bot max-w-[85%] sm:max-w-[75%] bg-muted px-4 py-2.5">
                {msg.type === 'quote' && <div className="mb-2"><Badge variant="outline" className="text-xs">{msg.category}</Badge></div>}
                <p className="text-sm whitespace-pre-wrap">{msg.type === 'quote' ? `\u00AB${msg.text}\u00BB` : msg.text}</p>
                {msg.author && <p className="text-xs text-muted-foreground mt-1">&mdash; {msg.author}</p>}
                {msg.type === 'menu' && msg.buttons && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {msg.buttons.map((btn) => (
                      <button key={btn} onClick={() => { if (socketRef.current) socketRef.current.emit('user:message', { text: btn }); }}
                        className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors border border-primary/20">{btn}</button>
                    ))}
                  </div>
                )}
                {msg.type === 'categories' && msg.categories && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {msg.categories.map((cat) => (
                      <button key={cat} onClick={() => { if (socketRef.current) socketRef.current.emit('user:message', { text: cat }); }}
                        className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors border border-primary/20">{cat}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        ))}
        {botTyping && (
          <div className="flex justify-start"><div className="chat-bubble-bot bg-muted px-4 py-3">
            <div className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div></div>
        )}
      </div>
      <div className="px-4 py-2 border-t flex gap-2 overflow-x-auto">
        {quickActions.map((a) => { const Ic = a.icon; return (
          <button key={a.label} onClick={() => { if (socketRef.current) socketRef.current.emit('user:message', { text: a.label }); }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors border border-primary/20 whitespace-nowrap shrink-0">
            <Ic className="w-3 h-3" />{a.label}
          </button>);
        })}
      </div>
      <div className="flex items-center gap-2 px-4 py-3 border-t bg-muted/20">
        <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Введите сообщение боту..." className="flex-1 text-sm" />
        <Button size="icon" onClick={send} disabled={!input.trim()} className="shrink-0"><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════ */
export default function HomePage() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalQuotesCount, setTotalQuotesCount] = useState(0);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialFetchDone = useRef(false);

  const {
    sessionId, user, todayQuote, allQuotes, batchQuotes, categories,
    selectedCategory, favorites, activeTab, quoteLoading,
    setTodayQuote, setAllQuotes, setBatchQuotes, setCategories,
    setSelectedCategory, setFavorites, addFavorite, removeFavorite,
    setActiveTab, setShowAuthDialog, setUser, setQuoteLoading, setSubscription,
  } = useAppStore();

  useEffect(() => setMounted(true), []);

  // Fetch initial data
  useEffect(() => {
    async function fetchAll() {
      try {
        const [todayRes, catsRes, quotesRes, favRes] = await Promise.all([
          fetch('/api/quotes/today'), fetch('/api/categories'),
          fetch('/api/quotes'), fetch(`/api/favorites?sessionId=${sessionId}`),
        ]);

        if (todayRes.ok) {
          const today = await todayRes.json();
          if (today && today.id) setTodayQuote(today);
        }
        if (catsRes.ok) {
          const cats = await catsRes.json();
          if (Array.isArray(cats)) setCategories(cats);
        }
        if (quotesRes.ok) {
          const quotes = await quotesRes.json();
          if (Array.isArray(quotes)) {
            setTotalQuotesCount(quotes.length);
            setAllQuotes(quotes);
          }
        }
        if (favRes.ok) {
          const favs = await favRes.json();
          if (Array.isArray(favs)) setFavorites(favs);
        }
      } catch (e) { console.error('Failed to load initial data:', e); }
      finally { setQuotesLoading(false); }
    }
    fetchAll();
  }, [sessionId, setTodayQuote, setCategories, setAllQuotes, setFavorites]);

  // Filter quotes when category or search changes (debounced)
  useEffect(() => {
    if (!initialFetchDone.current) {
      initialFetchDone.current = true;
      return;
    }
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    searchTimerRef.current = setTimeout(async () => {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const qs = params.toString();
      const url = `/api/quotes${qs ? '?' + qs : ''}`;
      try {
        const res = await fetch(url);
        setAllQuotes(await res.json());
      } catch (e) { console.error('Failed to fetch quotes:', e); }
    }, 300);

    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [selectedCategory, searchQuery, setAllQuotes]);

  const isFav = useCallback((qid: string) => favorites.some((f) => f.quoteId === qid), [favorites]);

  const toggleFavorite = useCallback(async (quote: QuoteType) => {
    if (isFav(quote.id)) {
      const fav = favorites.find((f) => f.quoteId === quote.id);
      if (fav) {
        await fetch(`/api/favorites?id=${fav.id}&sessionId=${sessionId}`, { method: 'DELETE' });
        removeFavorite(fav.id);
        toast({ title: 'Удалено из избранного', description: quote.author });
      }
    } else {
      const res = await fetch('/api/favorites', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quoteId: quote.id, sessionId, userId: user?.id || undefined }),
      });
      const data = await res.json();
      if (res.ok) { addFavorite(data); toast({ title: 'Добавлено в избранное', description: quote.author }); }
    }
  }, [sessionId, user, favorites, isFav, addFavorite, removeFavorite, toast]);

  const getNewQuote = useCallback(async () => {
    setQuoteLoading(true);
    const url = selectedCategory ? `/api/quotes/random?category=${selectedCategory}` : '/api/quotes/random';
    const res = await fetch(url);
    const q = await res.json();
    if (q.id) setTodayQuote(q);
    setQuoteLoading(false);
  }, [selectedCategory, setTodayQuote, setQuoteLoading]);

  const getFiveQuotes = useCallback(async () => {
    setQuoteLoading(true);
    const url = selectedCategory ? `/api/quotes/batch?count=5&category=${selectedCategory}` : '/api/quotes/batch?count=5';
    const res = await fetch(url);
    const quotes = await res.json();
    setBatchQuotes(quotes);
    setActiveTab('explore');
    setQuoteLoading(false);
  }, [selectedCategory, setActiveTab, setBatchQuotes, setQuoteLoading]);

  // Load subscription when user logs in
  useEffect(() => {
    if (user) {
      fetch(`/api/subscription?userId=${user.id}`)
        .then((r) => r.json())
        .then((sub) => {
          if (sub && sub.id) {
            setSubscription({
              ...sub,
              enabledDays: sub.enabledDays ? sub.enabledDays.split(',').map(Number) : [0, 1, 2, 3, 4, 5, 6],
              selectedCats: sub.selectedCats ? sub.selectedCats.split(',') : ['all'],
            });
          }
        })
        .catch(() => {});
    } else {
      setSubscription(null);
    }
  }, [user, setSubscription]);

  // Export favorites as JSON
  const exportFavorites = useCallback(() => {
    const data = favorites.map((f) => ({
      text: f.quote.text,
      author: f.quote.author,
      category: f.quote.category.name,
      addedAt: f.createdAt,
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quoteflow-favorites.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [favorites]);

  const logout = () => { setUser(null); toast({ title: 'Вы вышли из аккаунта', description: 'До встречи!' }); };

  return (
    <div className="min-h-screen flex flex-col">
      {/* ─── HEADER ─── */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/80 border-b border-border/50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg tracking-tight">QuoteFlow</span>
          </div>
          <div className="flex items-center gap-2">
            {mounted && (
              <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="rounded-full" aria-label="Тема">
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </Button>
            )}
            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-muted">
                  <User className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-medium max-w-[120px] truncate">{user.name || user.email}</span>
                </div>
                <Button variant="ghost" size="icon" onClick={logout} className="rounded-full text-muted-foreground hover:text-destructive" aria-label="Выйти">
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setShowAuthDialog('login')} className="gap-1.5 text-xs">
                <LogIn className="w-3.5 h-3.5" /> Войти
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ─── HERO ─── */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-6 sm:pt-14 sm:pb-8 relative">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center mb-8">
              <Badge variant="secondary" className="mb-3 text-xs sm:text-sm px-4 py-1.5">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />Telegram-бот + Веб-платформа
              </Badge>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight mb-3">
                Вдохновляющие цитаты<span className="text-primary"> каждый день</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                Получайте цитаты великих мыслителей по темам. Через Telegram-бот или прямо на сайте.
              </p>
            </motion.div>

            {/* Quote of the day + Action buttons */}
            {todayQuote && (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.15 }} className="max-w-2xl mx-auto mb-6">
                <div className="animate-pulse-glow">
                  <Card className="border-primary/20">
                    <CardContent className="p-6 sm:p-8">
                      <div className="flex items-center gap-2 mb-3">
                        <Star className="w-4 h-4 text-primary" />
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Цитата дня</span>
                      </div>
                      <blockquote className="text-lg sm:text-xl font-medium leading-relaxed mb-3">
                        &laquo;{todayQuote.text}&raquo;
                      </blockquote>
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <p className="text-muted-foreground font-medium">&mdash; {todayQuote.author}</p>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs" style={{ borderColor: todayQuote.category.color + '40', color: todayQuote.category.color }}>{todayQuote.category.name}</Badge>
                          <motion.button whileTap={{ scale: 0.85 }} onClick={() => toggleFavorite(todayQuote)} className="p-2 rounded-full hover:bg-accent transition-colors">
                            <Heart className={`w-5 h-5 ${isFav(todayQuote.id) ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`} />
                          </motion.button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* ACTION BUTTONS */}
                <div className="flex flex-wrap justify-center gap-2 mt-5">
                  <Button onClick={getNewQuote} disabled={quoteLoading} className="gap-2">
                    {quoteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    Новая цитата
                  </Button>
                  <Button variant="outline" onClick={getFiveQuotes} disabled={quoteLoading} className="gap-2">
                    <Layers className="w-4 h-4" />5 цитат
                  </Button>
                </div>

                {/* Topic quick selector */}
                {categories.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-2 mt-4">
                    <button onClick={() => setSelectedCategory(null)}
                      className={`text-xs px-3 py-1 rounded-full transition-all ${!selectedCategory ? 'bg-primary text-primary-foreground' : 'bg-muted/60 hover:bg-muted text-muted-foreground'}`}>
                      Все темы
                    </button>
                    {categories.map((cat) => (
                      <button key={cat.slug} onClick={() => setSelectedCategory(selectedCategory === cat.slug ? null : cat.slug)}
                        className="text-xs px-3 py-1 rounded-full transition-all"
                        style={selectedCategory === cat.slug
                          ? { backgroundColor: cat.color, color: '#fff' }
                          : { backgroundColor: cat.color + '18', color: cat.color }
                        }>
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
            {quotesLoading && !todayQuote && (
              <div className="flex justify-center py-14"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
            )}
          </div>
        </section>

        <Separator className="max-w-5xl mx-auto" />

        {/* ─── TABS ─── */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
            <TabsList className="grid w-full grid-cols-5 mb-6">
              {([
                ['home', 'Обзор', BookOpen],
                ['explore', 'Цитаты', CompassIcon],
                ['bot', 'Бот', MessageCircle],
                ['favorites', 'Избранное', Heart],
                ['settings', 'Настройки', Settings],
              ] as const).map(([val, label, Ic]) => (
                <TabsTrigger key={val} value={val} className="text-xs sm:text-sm gap-1.5">
                  <Ic className="w-3.5 h-3.5 hidden sm:block" />
                  {label}
                  {val === 'favorites' && favorites.length > 0 && (
                    <span className="ml-0.5 bg-primary text-primary-foreground text-[10px] rounded-full px-1.5 py-0.5 leading-none">{favorites.length}</span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            <AnimatePresence mode="wait">
              {/* ─── TAB: HOME ─── */}
              {activeTab === 'home' && (
                <motion.div key="home" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Цитат', value: String(totalQuotesCount), icon: Quote },
                      { label: 'Категорий', value: String(categories.length), icon: Palette },
                      { label: 'В избранном', value: String(favorites.length), icon: Heart },
                      { label: 'Найдено', value: String(allQuotes.length), icon: LayoutGridIcon },
                    ].map((stat) => (
                      <Card key={stat.label} className="border-border/50">
                        <CardContent className="p-4 text-center">
                          <stat.icon className="w-5 h-5 text-primary mx-auto mb-2" />
                          <p className="text-2xl font-bold">{stat.value}</p>
                          <p className="text-xs text-muted-foreground">{stat.label}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div>
                    <h2 className="text-xl font-bold mb-4">Возможности</h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { icon: Bell, title: 'Настройка расписания', desc: 'Выберите дни недели и время получения цитат: каждый день, будни, раз в неделю или произвольные дни.', color: '#F59E0B' },
                        { icon: Shuffle, title: 'Новая цитата / 5 цитат', desc: 'Получайте случайную цитату или сразу 5 новых по выбранной теме одним нажатием.', color: '#10B981' },
                        { icon: Heart, title: 'Избранное', desc: 'Сохраняйте цитаты в личную коллекцию с возможностью добавления заметок и экспорта.', color: '#EC4899' },
                        { icon: UserPlus, title: 'Регистрация и вход', desc: 'Создайте аккаунт для синхронизации настроек и избранного между устройствами.', color: '#8B5CF6' },
                        { icon: Palette, title: '8 тематик', desc: 'Философия, мотивация, счастье, мировоззрение, семья, финансы, наука, любовь.', color: '#6366F1' },
                        { icon: Bot, title: 'Telegram интеграция', desc: 'Живой чат-бот с WebSocket и полная интеграция с сайтом через общую базу данных.', color: '#14B8A6' },
                      ].map((f) => (
                        <Card key={f.title} className="border-border/50 hover:shadow-md transition-shadow">
                          <CardContent className="p-4">
                            <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ backgroundColor: f.color + '15' }}>
                              <f.icon className="w-4.5 h-4.5" style={{ color: f.color }} />
                            </div>
                            <h3 className="font-semibold text-sm mb-1">{f.title}</h3>
                            <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
                    <CardContent className="p-6 sm:p-8">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-[#0088CC] flex items-center justify-center shrink-0"><MessageCircle className="w-7 h-7 text-white" /></div>
                        <div className="flex-1">
                          <h2 className="text-lg font-bold mb-1">Подключите Telegram-бота</h2>
                          <p className="text-sm text-muted-foreground leading-relaxed">Начните получать цитаты прямо в Telegram. Бесплатно, без подписок и рекламы.</p>
                        </div>
                        <Button onClick={() => setActiveTab('bot')} className="shrink-0 gap-2"><ExternalLink className="w-4 h-4" />Открыть бота</Button>
                      </div>
                    </CardContent>
                  </Card>

                  <div>
                    <h2 className="text-xl font-bold mb-4">Как начать</h2>
                    <div className="grid sm:grid-cols-4 gap-4">
                      {[
                        { step: '1', title: 'Зарегистрируйтесь', desc: 'Создайте бесплатный аккаунт для сохранения настроек.' },
                        { step: '2', title: 'Настройте расписание', desc: 'Выберите дни, время и темы цитат.' },
                        { step: '3', title: 'Получайте цитаты', desc: 'Цитаты будут приходить по вашему расписанию.' },
                        { step: '4', title: 'Подключите бота', desc: 'Свяжите аккаунт с Telegram для получения в мессенджере.' },
                      ].map((item) => (
                        <div key={item.step} className="relative">
                          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold mb-3">{item.step}</div>
                          <h3 className="font-semibold text-sm mb-1">{item.title}</h3>
                          <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ─── TAB: EXPLORE ─── */}
              {activeTab === 'explore' && (
                <motion.div key="explore" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  {/* Batch quotes banner */}
                  {batchQuotes.length > 0 && (
                    <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-transparent mb-6">
                      <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-primary" />
                            <h3 className="font-semibold text-sm">5 случайных цитат</h3>
                            <Badge variant="secondary" className="text-xs">{selectedCategory ? categories.find((c) => c.slug === selectedCategory)?.name : 'Все темы'}</Badge>
                          </div>
                          <button onClick={() => setBatchQuotes([])} className="text-muted-foreground hover:text-foreground transition-colors p-1" aria-label="Закрыть">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid gap-3">
                          {batchQuotes.map((q) => (
                            <QuoteCard key={q.id} quote={q} isFavorite={isFav(q.id)} onToggleFavorite={() => toggleFavorite(q)} compact />
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  <div className="grid lg:grid-cols-[260px_1fr] gap-6">
                    <div className="space-y-2">
                      <button onClick={() => setSelectedCategory(null)} className={`w-full text-left p-3 rounded-xl border-2 transition-all text-sm font-medium ${!selectedCategory ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:border-primary/40'}`}>Все цитаты</button>
                      {categories.map((cat) => {
                        const CatIcon = ICON_MAP[cat.icon];
                        return (
                        <motion.button key={cat.slug} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setSelectedCategory(selectedCategory === cat.slug ? null : cat.slug)}
                          className={`w-full text-left p-3 rounded-xl border-2 transition-all ${selectedCategory === cat.slug ? 'border-primary shadow-sm bg-primary/5' : 'border-border hover:border-primary/40'}`}>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: cat.color + '18' }}>
                              {CatIcon ? <CatIcon className="w-4 h-4" style={{ color: cat.color }} /> : <BookOpen className="w-4 h-4" style={{ color: cat.color }} />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm truncate">{cat.name}</p>
                              <p className="text-xs text-muted-foreground">{cat._count?.quotes || 8} цитат</p>
                            </div>
                          </div>
                        </motion.button>
                        );
                      })}
                      <Separator className="my-3" />
                      <Button variant="outline" onClick={getFiveQuotes} disabled={quoteLoading} className="w-full gap-2 text-sm">
                        <Layers className="w-4 h-4" />{quoteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : '5 случайных'}
                      </Button>
                      <Button variant="outline" onClick={getNewQuote} disabled={quoteLoading} className="w-full gap-2 text-sm">
                        <Shuffle className="w-4 h-4" />{quoteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Одна случайная'}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <h2 className="text-lg font-bold">{selectedCategory ? categories.find((c) => c.slug === selectedCategory)?.name || 'Цитаты' : 'Все цитаты'}</h2>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <div className="relative flex-1 sm:w-56">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                            <Input placeholder="Поиск цитат..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 text-sm h-8" />
                            {searchQuery && (
                              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <span className="text-sm text-muted-foreground whitespace-nowrap">{allQuotes.length} шт.</span>
                        </div>
                      </div>
                      {allQuotes.length === 0 && (
                        <div className="text-center py-12">
                          <Search className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                          <p className="text-muted-foreground font-medium mb-1">
                            {searchQuery ? 'Ничего не найдено' : 'Цитаты не загружены'}
                          </p>
                          <p className="text-sm text-muted-foreground/70">
                            {searchQuery ? 'Попробуйте изменить поисковый запрос' : 'Попробуйте обновить страницу'}
                          </p>
                        </div>
                      )}
                      <div className="grid gap-3">
                        {allQuotes.map((q) => (
                          <QuoteCard key={q.id} quote={q} isFavorite={isFav(q.id)} onToggleFavorite={() => toggleFavorite(q)} compact />
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ─── TAB: BOT ─── */}
              {activeTab === 'bot' && (
                <motion.div key="bot" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="grid lg:grid-cols-2 gap-6">
                    <div>
                      <h2 className="text-lg font-bold mb-3">Демо Telegram-бота</h2>
                      <p className="text-sm text-muted-foreground mb-4">Попробуйте взаимодействие с ботом — это симуляция реального Telegram-бота.</p>
                      <BotChat />
                    </div>
                    <div className="space-y-4">
                      <h2 className="text-lg font-bold">Интеграция с Telegram</h2>
                      <p className="text-sm text-muted-foreground leading-relaxed">QuoteFlow Bot доставляет цитаты прямо в Telegram. Сайт и бот делят общую базу данных через API.</p>
                      <div className="space-y-3">
                        {[
                          { title: 'Telegram Bot API', desc: 'Бот отправляет сообщения, обрабатывает команды и управляет подписками через вебхуки.', icon: Bot },
                          { title: 'Webhook интеграция', desc: 'Подписки и настройки синхронизируются между платформами в реальном времени.', icon: Globe },
                          { title: 'WebSocket', desc: 'Мгновенное обновление данных на сайте через Socket.IO.', icon: MessageCircle },
                          { title: 'Персонализация', desc: 'Частота, время, дни недели и темы — настраивается через бота или на сайте.', icon: Settings },
                        ].map((item) => (
                          <Card key={item.title} className="border-border/50"><CardContent className="p-4 flex gap-3">
                            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><item.icon className="w-4 h-4 text-primary" /></div>
                            <div><h3 className="font-semibold text-sm mb-0.5">{item.title}</h3><p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p></div>
                          </CardContent></Card>
                        ))}
                      </div>
                      <Card className="border-primary/20 bg-muted/30"><CardContent className="p-4">
                        <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Terminal className="w-4 h-4 text-primary" />Команды бота</h3>
                        <div className="space-y-1.5 text-xs font-mono">
                          {[
                            { cmd: '/start', desc: 'Запустить бота' },
                            { cmd: '/quote', desc: 'Случайная цитата' },
                            { cmd: '/today', desc: 'Цитата дня' },
                            { cmd: '/categories', desc: 'Категории' },
                            { cmd: '/settings', desc: 'Настройки' },
                            { cmd: '/favorites', desc: 'Избранное' },
                            { cmd: '/export', desc: 'Скачать коллекцию' },
                          ].map((c) => (
                            <div key={c.cmd} className="flex items-center justify-between">
                              <span className="text-primary">{c.cmd}</span><span className="text-muted-foreground">{c.desc}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent></Card>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ─── TAB: FAVORITES ─── */}
              {activeTab === 'favorites' && (
                <motion.div key="favorites" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold">Моё избранное</h2>
                    {favorites.length > 0 && <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={exportFavorites}><Download className="w-3.5 h-3.5" />Экспорт JSON</Button>}
                  </div>
                  {favorites.length > 0 ? (
                    <div className="grid gap-3">{favorites.map((fav: Favorite) => (
                      <QuoteCard key={fav.id} quote={fav.quote} isFavorite onToggleFavorite={() => toggleFavorite(fav.quote)} compact />
                    ))}</div>
                  ) : (
                    <div className="text-center py-16">
                      <Heart className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                      <p className="text-muted-foreground font-medium mb-1">Пока пусто</p>
                      <p className="text-sm text-muted-foreground/70 mb-4">Нажмите на сердце у цитаты, чтобы сохранить</p>
                      <Button variant="outline" onClick={() => setActiveTab('explore')} className="gap-2"><BookOpen className="w-4 h-4" />Смотреть цитаты</Button>
                    </div>
                  )}
                </motion.div>
              )}

              {/* ─── TAB: SETTINGS ─── */}
              {activeTab === 'settings' && (
                <motion.div key="settings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="max-w-2xl mx-auto space-y-6">
                  <div>
                    <h2 className="text-xl font-bold mb-1">Настройки</h2>
                    <p className="text-sm text-muted-foreground">Настройте расписание получения цитат, выберите темы и время</p>
                  </div>
                  <SettingsPanel />
                </motion.div>
              )}
            </AnimatePresence>
          </Tabs>
        </div>
      </main>

      {/* ─── FOOTER ─── */}
      <footer className="mt-auto border-t bg-muted/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-primary flex items-center justify-center"><Sparkles className="w-3 h-3 text-primary-foreground" /></div>
              <span className="text-sm font-semibold">QuoteFlow</span>
              <span className="text-xs text-muted-foreground">— Вдохновляющие цитаты каждый день</span>
            </div>
            <p className="text-xs text-muted-foreground">На основе статьи iXBT.com о Telegram-боте @Quote42_bot</p>
          </div>
        </div>
      </footer>

      {/* Auth Dialogs */}
      <AuthDialogs />
    </div>
  );
}

/* ─── Helper icon components ─── */
function CompassIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></svg>;
}
function LayoutGridIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>;
}
function Terminal({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>;
}