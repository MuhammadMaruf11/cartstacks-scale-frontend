/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  contactMessagesService,
  contactAddressesService,
  contactFormFieldsService,
} from "@/services/contactAdminService";
import toast from "react-hot-toast";

// Messages
export const useContactMessages = (params?: { page?: number; limit?: number; isRead?: boolean; search?: string }) =>
  useQuery({ queryKey: ["contact-messages", params], queryFn: () => contactMessagesService.getAll(params) });

export const useUpdateContactMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactMessagesService.update,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contact-messages"] }),
  });
};

export const useDeleteContactMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactMessagesService.delete,
    onSuccess: () => {
      toast.success("Message deleted successfully!");
      qc.invalidateQueries({ queryKey: ["contact-messages"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete message"),
  });
};

// Addresses
export const useContactAddresses = () =>
  useQuery({ queryKey: ["contact-addresses"], queryFn: () => contactAddressesService.getAll() });

export const useContactAddress = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["contact-addresses", id],
    queryFn: () => contactAddressesService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateContactAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactAddressesService.create,
    onSuccess: () => {
      toast.success("Address added successfully!");
      qc.invalidateQueries({ queryKey: ["contact-addresses"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add address"),
  });
};

export const useUpdateContactAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactAddressesService.update,
    onSuccess: () => {
      toast.success("Address updated successfully!");
      qc.invalidateQueries({ queryKey: ["contact-addresses"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update address"),
  });
};

export const useDeleteContactAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactAddressesService.delete,
    onSuccess: () => {
      toast.success("Address deleted successfully!");
      qc.invalidateQueries({ queryKey: ["contact-addresses"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete address"),
  });
};

// Form fields
export const useContactFormFields = () =>
  useQuery({ queryKey: ["contact-form-fields"], queryFn: () => contactFormFieldsService.getAll() });

export const useCreateContactFormField = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactFormFieldsService.create,
    onSuccess: () => {
      toast.success("Field added successfully!");
      qc.invalidateQueries({ queryKey: ["contact-form-fields"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add field"),
  });
};

export const useUpdateContactFormField = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactFormFieldsService.update,
    onSuccess: () => {
      toast.success("Field updated successfully!");
      qc.invalidateQueries({ queryKey: ["contact-form-fields"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update field"),
  });
};

export const useDeleteContactFormField = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactFormFieldsService.delete,
    onSuccess: () => {
      toast.success("Field deleted successfully!");
      qc.invalidateQueries({ queryKey: ["contact-form-fields"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete field"),
  });
};
