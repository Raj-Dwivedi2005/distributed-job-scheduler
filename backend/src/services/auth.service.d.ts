export declare function registerUser(name: string, email: string, password: string): Promise<{
    id: string;
    name: string;
    email: string;
}>;
export declare function loginUser(email: string, password: string): Promise<{
    token: string;
}>;
//# sourceMappingURL=auth.service.d.ts.map