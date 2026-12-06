import AuthGuard from "../../components/auth/AuthGuard";

export default function DetailsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AuthGuard>{children}</AuthGuard>;
}
