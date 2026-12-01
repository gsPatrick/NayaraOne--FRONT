import AuthFlow from "@/components/organisms/AuthFlow/AuthFlow";

export const metadata = {
  title: "Entrar — Nayara One",
  description: "Acesse ou crie sua conta no Nayara One.",
};

export default function EntrarPage() {
  return (
    <>
      {/* Baixa a imagem do login com prioridade alta já no início, em vez de esperar o CSS pintar o fundo */}
      <link rel="preload" as="image" href="/auth/login-bg.jpg" fetchPriority="high" />
      <AuthFlow />
    </>
  );
}
