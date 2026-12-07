export type GetJsonResult<T extends Record<string, any>> = {
    indent: number;
    data: T;
    content: string;
};

export type ReadJsonOptions<Parse extends boolean> = {
    parse?: Parse;
    stripBOM?: boolean;
};

export type WriteJsonOptions = {
    indent?: number;
    writeFile?: boolean;
    onContent?: (content: string) => string;
};

export type WriteJsonResult<T> = {
    path: string;
    data: T;
    content: string;
};
