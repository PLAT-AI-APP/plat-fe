import React from "react";

interface LoginLayoutProps {
  children: React.ReactNode;
}
const AuthLayout = ({ children }: LoginLayoutProps) => {
  return (
    <div className="relative flex min-h-[calc(100dvh-var(--header-height))] w-full items-center justify-center bg-dark">
      {children}
    </div>
  );
};

export default AuthLayout;
