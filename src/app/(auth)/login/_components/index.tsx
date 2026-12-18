import LoginForm from "./LoginForm";

interface LoginCompProps {
  onLoginSuccess?: () => void;
}

const LoginComp = ({ onLoginSuccess }: LoginCompProps) => {
  return <LoginForm onLoginSuccess={onLoginSuccess} />;
};

export default LoginComp;
