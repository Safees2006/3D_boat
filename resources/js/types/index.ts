import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface AdminNotificationItem {
    id: string;
    data: {
        customization_request_id?: number;
        reference_number?: string;
        customer_name?: string;
        boat_name?: string;
        title?: string;
        message?: string;
        action_url?: string;
        submitted_at?: string;
    };
    readAt: string | null;
    createdAt: string | null;
}

export interface AdminContext {
    roleLabel: string;
    unreadNotificationsCount: number;
    notifications: AdminNotificationItem[];
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    admin: AdminContext | null;
    flash?: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}
