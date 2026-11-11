import { ApiError } from '../utils/ApiError.js';
export const validate = (schema, target = 'body') => {
    return (req, _res, next) => {
        const result = schema.safeParse(req[target]);
        if (!result.success) {
            return next(new ApiError(400, result.error.issues.map((i) => i.message).join(', ')));
        }
        req[target] = result.data;
        next();
    };
};
//# sourceMappingURL=validate.js.map