
import { Suspense } from "react";
import AuthForm from "@/app/components/AuthForm";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
