import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';

const graphqlUrl = import.meta.env.VITE_GRAPHQL_URL || '/graphql';

const httpLink = new HttpLink({
    uri: graphqlUrl,
    fetch: (uri, options = {}) => {
        const token = sessionStorage.getItem('mutatedToken');

        options.headers = {
            ...options.headers,
            Authorization: token ? token : '',
        };

        return fetch(uri, options);
    },
});

export const client = new ApolloClient({
    link: httpLink,
    cache: new InMemoryCache({
        typePolicies: {
            MeResponse: {
                keyFields: false,
            },
            // A student's vastuuohjaaja and HOKS discussions have no id of their own: by the
            // student, the answer of a change (e.g. setStudentAdvisor) updates the shown card.
            StudentAdvising: {
                keyFields: ['studentId'],
            },
        },
    }),
});
