import toast from "react-hot-toast";

// react-hot-toast has no warning/info variants, so those are added here. success / error are the plain toast calls
// (11EK: exposed here too - the order list's export used notify.success / notify.error, which did not exist). One
// notification system (the root <Toaster />); the axios interceptor never toasts, so the component/hook that owns an
// action is the only place that reports its result.
export const notify = {
  success: (content: string) => toast.success(content),
  error: (content: string) => toast.error(content),
  warning: (content: string, seconds = 5) => toast(content, { icon: "⚠️", duration: seconds * 1000 }),
  info: (content: string, seconds = 4) => toast(content, { icon: "ℹ️", duration: seconds * 1000 }),
};
