import { authConfigured } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

const Login = () => (
  <main className="login">
    <div style={{ width: "100%", maxWidth: 360 }}>
      <p className="eyebrow">Ya Şöyle Olsaydı?</p>
      <h1 className="title">Stüdyo</h1>
      <p className="lede">Yönetim paneline giriş</p>
      {authConfigured() ? (
        <LoginForm />
      ) : (
        <div className="banner bad">
          <b>Panel kilitli</b>
          Sunucuda PANEL_PASSWORD ve en az 16 karakterlik PANEL_SECRET ortam
          değişkenleri tanımlanmadan panel hiçbir isteğe yanıt vermez.
        </div>
      )}
    </div>
  </main>
);
export default Login;
