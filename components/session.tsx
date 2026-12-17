"use client"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type FormEvent,
} from "react"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconBook2, IconBox, IconLogout } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
const input = "block min-h-11 w-full border-2 bg-input px-3"
const Context = createContext<SupabaseClient | null>(null)
export function useClient() {
  const client = useContext(Context)
  if (!client) throw new Error("Sesi diperlukan")
  return client
}
let browserClient: SupabaseClient | undefined
function getClient(url: string, key: string) {
  return (browserClient ??= createClient(url, key))
}
function Login({ client }: { client: SupabaseClient }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setError("")
    setBusy(true)

    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      })
      if (error)
        setError("Gagal masuk. Periksa email dan kata sandi, lalu coba lagi.")
    } catch {
      setError("Gagal terhubung. Coba lagi.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="max-w-md space-y-3 border-2 bg-card p-4 shadow-md"
    >
      <h2 className="font-head text-lg">Masuk ke Buku Catatan Kantin</h2>
      <label className="block text-sm font-bold">
        Email
        <input
          className={input}
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </label>
      <label className="block text-sm font-bold">
        Kata sandi
        <input
          className={input}
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <Button type="submit" disabled={busy}>
        {busy ? "Memeriksa…" : "Masuk"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}

function Navigation() {
  const pathname = usePathname()
  const client = useClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function logout() {
    setBusy(true)
    setError("")
    try {
      const result = await client.auth.signOut({ scope: "local" })
      if (result.error) throw result.error
    } catch {
      setError("Gagal keluar. Silakan coba lagi.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <header className="border-b-2 bg-card">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-3 sm:gap-3 sm:px-8"
      >
        {[
          { href: "/", label: "Laporan", icon: IconBook2 },
          { href: "/barang", label: "Daftar barang", icon: IconBox },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="inline-flex min-h-11 items-center gap-2 border-2 border-transparent px-2 text-sm font-bold hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 aria-[current=page]:border-border aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:shadow-sm sm:px-4"
          >
            <Icon size={19} aria-hidden="true" />
            {label}
          </Link>
        ))}
        <button
          type="button"
          aria-label="Keluar"
          title="Keluar"
          disabled={busy}
          onClick={logout}
          className="ml-auto inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 px-2 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <IconLogout size={20} aria-hidden="true" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </nav>
      {error && (
        <p
          role="alert"
          className="px-4 pb-2 text-center text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </header>
  )
}

export function Session({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<SupabaseClient | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (!url || !key) return

    const supabase = getClient(url, key)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null)
      setClient(supabase)
      setReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )

  if (!configured || !ready || !client || !userId)
    return (
      <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 px-5 py-8">
        {!configured ? (
          <p>Konfigurasi Supabase belum tersedia.</p>
        ) : !ready || !client ? (
          <p>Memeriksa sesi…</p>
        ) : (
          <Login client={client} />
        )}
      </main>
    )
  return (
    <Context.Provider key={userId} value={client}>
      <Navigation />
      {children}
    </Context.Provider>
  )
}
